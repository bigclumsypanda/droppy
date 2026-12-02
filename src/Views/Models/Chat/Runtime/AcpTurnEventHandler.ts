import type { PromptResponse, SessionUpdate, ToolCallContent } from "@agentclientprotocol/sdk/unstable";

import { ACP_TOOL_SERVER } from "@/Application/Agents/Acp/Config/AcpAgentConfig";
import { ToolIoSanitizer } from "@/Application/Agents/Tools/ToolIoSanitizer";
import { McpToolName } from "@/Application/Mcp/Models/McpToolName";

import { AgentTurnEvents } from "./AgentTurnEvents";

/** Droppy's own tools, called through Droppy's MCP server, are told by Droppy's executor, not again here. */
export class AcpTurnEventHandler extends AgentTurnEvents
{
  private static readonly READS: ReadonlySet<string> = new Set(["read", "search", "fetch", "think"]);
  private readonly names = new Map<string, { readonly name: string; readonly kind: string | null }>();
  private toolCalls = 0;
  /** Tokens the session holds, as the agent last told (`usage_update`): what the context meter shows. */
  private held: number | null = null;

  started(): void
  {
    this.emitStarted();
  }

  handle(update: SessionUpdate): void
  {
    switch (update.sessionUpdate) {
      case "agent_message_chunk":
        if (update.content.type === "text") {
          this.emitText(update.content.text);
        }

        return;

      case "agent_thought_chunk":
        if (update.content.type === "text") {
          this.emitReasoning(update.content.text);
        }

        return;

      case "tool_call": {
        const name = AcpTurnEventHandler.toolName(update._meta, update.title);

        if (AcpTurnEventHandler.droppys(name)) {
          return;
        }

        this.names.set(update.toolCallId, { name, kind: update.kind ?? null });
        this.toolCalls += 1;
        this.externalToolRequested(name, update.toolCallId, ToolIoSanitizer.compactToolPayload(update.rawInput));

        return;
      }

      case "tool_call_update": {
        const known = this.names.get(update.toolCallId);

        if (known === undefined || (update.status !== "completed" && update.status !== "failed")) {
          return;
        }

        this.names.delete(update.toolCallId);
        const output = AcpTurnEventHandler.text(update.content) ?? ToolIoSanitizer.compactToolPayload(update.rawOutput);

        this.externalToolEnded({
          toolName: known.name,
          toolCallId: update.toolCallId,
          isError: update.status === "failed",
          ...(output === undefined ? {} : { output }),
          readOnly: known.kind !== null && AcpTurnEventHandler.READS.has(known.kind),
        });

        return;
      }

      case "usage_update":
        this.held = update.used;

        return;

      default:
        return;
    }
  }

  stopped(response: PromptResponse): void
  {
    if (response.stopReason === "cancelled") {
      this.emitCancelled();

      return;
    }

    if (response.stopReason === "refusal") {
      this.handleFatalError(new Error("The agent refused to go on with this request."));

      return;
    }

    this.outcomeValue = response.stopReason === "max_turn_requests" ? "step-limit" : "completed";
    this.truncatedValue = response.stopReason === "max_tokens";

    this.emitCompleted({
      steps: this.currentStep(),
      toolCalls: this.toolCalls,
      ...this.usage(response),
      ...(this.outcomeValue === "step-limit" ? { message: "The agent reached its limit of requests for this turn. Narrow the request." } : {}),
    });
  }

  /** What the agent told it holds, else what the turn's request used. */
  private usage(response: PromptResponse): { readonly inputTokens?: number; readonly outputTokens?: number }
  {
    if (this.held !== null) {
      return { inputTokens: this.held, outputTokens: 0 };
    }

    return response.usage === undefined || response.usage === null ? {} : { inputTokens: response.usage.inputTokens, outputTokens: response.usage.outputTokens };
  }

  /** Claude Code tells it in `_meta.claudeCode.toolName`; else the title. */
  private static toolName(meta: unknown, title: string): string
  {
    const told = (meta as { readonly claudeCode?: { readonly toolName?: unknown } } | null | undefined)?.claudeCode?.toolName;

    return typeof told === "string" && told.length > 0 ? told : title;
  }

  /** A tool of Droppy's own run through its executor (which tells it), not a project MCP server's it passes on. */
  private static droppys(name: string): boolean
  {
    const prefix = `mcp__${ACP_TOOL_SERVER}__`;

    return name.startsWith(prefix) && !McpToolName.isNamespaced(name.slice(prefix.length));
  }

  /** Bounded; none without any. */
  private static text(content: readonly ToolCallContent[] | null | undefined): string | undefined
  {
    const parts = (content ?? []).flatMap((part) => (part.type === "content" && part.content.type === "text" ? [part.content.text] : []));

    return parts.length === 0 ? undefined : ToolIoSanitizer.compactToolPayload(parts.join("\n"));
  }
}
