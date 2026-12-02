import type { DroppyRecordedToolCall } from "@/Application/Agents/Interfaces/DroppyRecordedToolCall";
import type { DroppyGenerationOutcome } from "@/Application/Agents/Types/DroppyGenerationOutcome";
import { ProviderErrorNormalizer } from "@/Application/Security/ProviderError/ProviderErrorNormalizer";

import type { AgentTurnEventsDependencies } from "./Interfaces/AgentTurnEventsDependencies";
import type { ExternalToolEnd } from "./Interfaces/ExternalToolEnd";

/**
 * Droppy's own tools are emitted by the tool executor; a tool the agent runs itself (a project MCP server's under Pi,
 * Claude Code's own under ACP) is told here as an external tool.
 */
export abstract class AgentTurnEvents
{
  protected readonly dependencies: AgentTurnEventsDependencies;
  private readonly stepText = new Map<number, string>();
  private readonly stepToolCalls = new Map<number, (DroppyRecordedToolCall & { readonly stepNumber: number })[]>();
  private readonly committedOperationIdList: string[] = [];
  private readonly externalStartedAt = new Map<string, number>();
  private stepNumber = 1;
  protected finalTextValue = "";
  protected outcomeValue: DroppyGenerationOutcome = "completed";
  protected truncatedValue = false;
  private failureMessageValue: string | null = null;

  constructor(dependencies: AgentTurnEventsDependencies)
  {
    this.dependencies = dependencies;
  }

  get finalText(): string
  {
    return this.finalTextValue;
  }

  get outcome(): DroppyGenerationOutcome
  {
    return this.outcomeValue;
  }

  get truncated(): boolean
  {
    return this.truncatedValue;
  }

  get failureMessage(): string | null
  {
    return this.failureMessageValue;
  }

  get committedOperationIds(): readonly string[]
  {
    return this.committedOperationIdList;
  }

  get stepTextByStep(): ReadonlyMap<number, string>
  {
    return this.stepText;
  }

  get stepToolCallsByStep(): ReadonlyMap<number, readonly (DroppyRecordedToolCall & { readonly stepNumber: number })[]>
  {
    return this.stepToolCalls;
  }

  currentStep(): number
  {
    return Math.max(1, this.stepNumber);
  }

  recordCommittedOperation(operationId: string): void
  {
    if (!this.committedOperationIdList.includes(operationId)) {
      this.committedOperationIdList.push(operationId);
    }
  }

  recordToolCall(record: DroppyRecordedToolCall & { readonly stepNumber: number }): void
  {
    const calls = this.stepToolCalls.get(record.stepNumber) ?? [];
    calls.push(record);
    this.stepToolCalls.set(record.stepNumber, calls);
    this.stepNumber = record.stepNumber + 1;
  }

  handleFatalError(error: unknown): void
  {
    const diagnostic = ProviderErrorNormalizer.normalize(error, {
      operation: "generate",
      profileId: this.dependencies.profileId,
      modelId: this.dependencies.modelId,
    });

    this.outcomeValue = "error";
    this.failureMessageValue = diagnostic.message;
    this.dependencies.emit({ ...this.dependencies.base, type: "provider-error", diagnostic });
  }

  protected emitStarted(): void
  {
    const { base, emit, profileId, modelId, stepLimit } = this.dependencies;

    emit({ ...base, type: "generation-started", profileId, modelId, stepLimit });
  }

  protected emitText(delta: string): void
  {
    const step = this.currentStep();

    this.stepText.set(step, `${this.stepText.get(step) ?? ""}${delta}`);
    this.finalTextValue += delta;
    this.dependencies.emit({ ...this.dependencies.base, type: "text-delta", stepNumber: step, delta });
  }

  protected emitReasoning(delta: string): void
  {
    this.dependencies.emit({ ...this.dependencies.base, type: "reasoning-delta", stepNumber: this.currentStep(), delta });
  }

  protected emitCompleted(summary: { readonly steps: number; readonly toolCalls: number; readonly message?: string; readonly inputTokens?: number; readonly outputTokens?: number }): void
  {
    this.dependencies.emit({
      ...this.dependencies.base,
      type: "generation-completed",
      outcome: this.outcomeValue,
      finalText: this.finalTextValue,
      steps: summary.steps,
      toolCalls: summary.toolCalls,
      ...(this.truncatedValue ? { truncated: true } : {}),
      ...(summary.inputTokens === undefined ? {} : { inputTokens: summary.inputTokens }),
      ...(summary.outputTokens === undefined ? {} : { outputTokens: summary.outputTokens }),
      ...(summary.message === undefined ? {} : { message: summary.message }),
    });
  }

  protected emitCancelled(): void
  {
    this.outcomeValue = "cancelled";
    this.dependencies.emit({ ...this.dependencies.base, type: "cancelled", committedOperationIds: [...this.committedOperationIdList] });
  }

  protected externalToolRequested(toolName: string, toolCallId: string, input?: string): void
  {
    if (this.externalStartedAt.has(toolCallId)) {
      return;
    }

    this.externalStartedAt.set(toolCallId, Date.now());

    const { base, emit } = this.dependencies;
    const stepNumber = this.currentStep();

    emit({ ...base, type: "tool-requested", stepNumber, toolName, toolCallId, ...(input === undefined ? {} : { input }) });
    emit({ ...base, type: "tool-execution-started", stepNumber, toolName, toolCallId });
  }

  protected externalToolEnded(end: ExternalToolEnd): void
  {
    const startedAt = this.externalStartedAt.get(end.toolCallId);
    const durationMs = startedAt === undefined ? 0 : Math.max(0, Date.now() - startedAt);
    const { base, emit } = this.dependencies;
    const stepNumber = this.currentStep();

    this.externalStartedAt.delete(end.toolCallId);

    if (end.isError) {
      emit({ ...base, type: "tool-result", stepNumber, toolName: end.toolName, toolCallId: end.toolCallId, category: "error", durationMs, message: end.output ?? `${end.toolName} failed` });

      return;
    }

    emit({
      ...base,
      type: "tool-result",
      stepNumber,
      toolName: end.toolName,
      toolCallId: end.toolCallId,
      // Without a clear read-only mark, a call is taken as a change rather than assumed safe.
      category: end.readOnly === true ? "read" : "mutation",
      durationMs,
      ...(end.summary === undefined ? {} : { summary: end.summary }),
      ...(end.output === undefined ? {} : { output: end.output }),
      ...(end.files === undefined ? {} : { files: end.files }),
    });
  }
}
