import type { AgentMessage, AgentTurnContext } from "@earendil-works/pi-agent-core";
import type { AssistantMessage, StopReason, Usage } from "@earendil-works/pi-ai";
import { contentText } from "@earendil-works/pi-ai";

import { PiRepeatedFailureGuard } from "./PiRepeatedFailureGuard";

/** In-run working state only, never durable conversation storage. */
export class PiRunTracker
{
  private textValue = "";
  private reasoningValue = "";
  private stepCount = 0;
  private toolCallCount = 0;
  private stepLimitReached = false;
  private finalAssistant: AssistantMessage | null = null;
  private readonly maxSteps: number;
  readonly failureGuard = new PiRepeatedFailureGuard();

  constructor(maxSteps: number)
  {
    this.maxSteps = maxSteps;
  }

  /** At least one step, or none at all. */
  static clampStepLimit(requested: number | undefined): number
  {
    if (requested === undefined || !Number.isSafeInteger(requested)) {
      return Number.POSITIVE_INFINITY;
    }

    return Math.max(1, requested);
  }

  get steps(): number
  {
    return this.stepCount;
  }

  get toolCalls(): number
  {
    return this.toolCallCount;
  }

  appendText(delta: string): void
  {
    this.textValue += delta;
  }

  appendReasoning(delta: string): void
  {
    this.reasoningValue += delta;
  }

  reasoning(): string
  {
    return this.reasoningValue;
  }

  recordMessage(message: AgentMessage): void
  {
    if (message.role === "assistant") {
      this.finalAssistant = message;
    }
  }

  recordToolEnd(): void
  {
    this.toolCallCount += 1;
  }

  recordTurnEnd(message: AgentMessage): void
  {
    if (message.role === "assistant") {
      this.finalAssistant = message;
    }

    this.stepCount += 1;
  }

  shouldStopAfterTurn(context: AgentTurnContext): boolean
  {
    const repeating = this.failureGuard.shouldStop(context);
    // Pi calls `finishTurn` before `turn_end`, so the turn being finished is not in `stepCount` yet.
    const reached = this.stepCount + 1 >= this.maxSteps;

    if (reached || repeating) {
      this.stepLimitReached = true;
    }

    return reached || repeating;
  }

  /** "step-limit" covers every loop guard; `stopMessage` explains a non-budget stop. */
  outcome(): "completed" | "step-limit"
  {
    return this.stepLimitReached ? "step-limit" : "completed";
  }

  stopMessage(): string | null
  {
    return this.failureGuard.stopMessage();
  }

  truncated(): boolean
  {
    return this.finalAssistant?.stopReason === "length";
  }

  stopReason(): StopReason | null
  {
    return this.finalAssistant?.stopReason ?? null;
  }

  errorMessage(): string | null
  {
    return this.finalAssistant?.errorMessage ?? null;
  }

  usage(): Usage | null
  {
    return this.finalAssistant?.usage ?? null;
  }

  /** Uncached, cached and cache-written input of the last request. */
  contextTokens(): number | null
  {
    const usage = this.usage();

    return usage === null ? null : usage.input + usage.cacheRead + usage.cacheWrite;
  }

  /** Falls back to the final assistant message content. */
  text(): string
  {
    if (this.textValue.length > 0) {
      return this.textValue;
    }

    const assistant = this.finalAssistant;

    if (assistant === null) {
      return "";
    }

    return contentText(assistant.content);
  }
}
