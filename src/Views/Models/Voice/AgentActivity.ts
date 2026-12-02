import { WATCH_SCREEN_TOOL } from "@/Application/Agents/Config/AgentToolNames";
import type { AgentTurnSignal } from "@/Application/Agents/Types/AgentTurnSignal";

import { AGENT_ACTIVITY_SILENT_TOOLS } from "./Config/AgentActivityConfig";
import { ToolActivityGuess } from "./ToolActivityGuess";
import type { AgentActivityKind } from "./Types/AgentActivityKind";

/**
 * Tools of one step run together: the latest one still running is what it does (a remark said beside `watch_screen`
 * ends, and it is still watching).
 */
export class AgentActivity
{
  private kind: AgentActivityKind | null = null;
  /** By call id, in the order they were asked for. */
  private readonly running = new Map<string, AgentActivityKind>();
  private readonly listeners = new Set<() => void>();
  private hearing = false;

  get current(): AgentActivityKind | null
  {
    return this.kind;
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }

  hear(signal: AgentTurnSignal): void
  {
    if (signal.kind === "started") {
      this.running.clear();
      this.set("thinking");

      return;
    }

    if (signal.kind === "ended") {
      this.running.clear();
      this.set(null);

      return;
    }

    const event = signal.event;

    switch (event.type) {
      case "tool-call-delta":
      case "tool-requested":
        if (!AGENT_ACTIVITY_SILENT_TOOLS.has(event.toolName)) {
          const kind = this.kindOf(event.toolName, event.type === "tool-requested" ? event.input : undefined);

          this.running.set(event.toolCallId, kind);
          this.set(kind);
        }

        return;
      case "tool-result":
      case "tool-validation-failed":
        this.running.delete(event.toolCallId);
        this.set([...this.running.values()].at(-1) ?? "thinking");

        return;
      case "generation-completed":
      case "cancelled":
        this.running.clear();
        this.set(null);

        return;
      default:
    }
  }

  private kindOf(toolName: string, input: string | undefined): AgentActivityKind
  {
    if (toolName !== WATCH_SCREEN_TOOL) {
      return ToolActivityGuess.of(toolName);
    }

    if (input !== undefined && /"(?:sound"\s*:\s*false|stop"\s*:\s*true)/.test(input)) {
      this.hearing = false;
    } else if (input !== undefined && /"sound"\s*:\s*true/.test(input)) {
      this.hearing = true;
    }

    return this.hearing ? "hearing" : "watching";
  }

  reset(): void
  {
    this.running.clear();
    this.hearing = false;
    this.set(null);
  }

  private set(kind: AgentActivityKind | null): void
  {
    if (kind === this.kind) {
      return;
    }

    this.kind = kind;

    for (const listener of [...this.listeners]) {
      listener();
    }
  }
}
