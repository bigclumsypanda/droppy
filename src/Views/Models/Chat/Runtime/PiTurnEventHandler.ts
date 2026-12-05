import { PI_RETRY_DROPPED_CALL } from "@/Application/Agents/Pi/Config/PiRetryConfig";
import type { PiAgentRunEvent } from "@/Application/Agents/Pi/Interfaces/PiAgentRunEvent";
import { McpToolName } from "@/Application/Mcp/Models/McpToolName";

import { AgentTurnEvents } from "./AgentTurnEvents";

export class PiTurnEventHandler extends AgentTurnEvents
{
  handle(event: PiAgentRunEvent): void
  {
    switch (event.type) {
      case "started":
        this.emitStarted();

        return;

      case "text-delta":
        this.emitText(event.delta);

        return;

      case "reasoning-delta":
        this.emitReasoning(event.delta);

        return;

      case "tool-call-delta":
        this.dependencies.emit({
          ...this.dependencies.base,
          type: "tool-call-delta",
          stepNumber: this.currentStep(),
          toolName: event.toolName,
          toolCallId: event.toolCallId,
          ...(event.input === undefined ? {} : { input: event.input }),
          ...(event.complete === true ? { complete: true } : {}),
        });

        return;

      case "replay":
        this.dependencies.emit({ ...this.dependencies.base, type: "turn-replay", replay: event.replay });

        return;

      case "steered":
        this.dependencies.emit({ ...this.dependencies.base, type: "steered", messages: event.messages });

        return;

      case "retrying":
        for (const call of event.calls) {
          this.dependencies.emit({
            ...this.dependencies.base,
            type: "tool-validation-failed",
            stepNumber: this.currentStep(),
            toolName: call.toolName,
            toolCallId: call.toolCallId,
            reason: PI_RETRY_DROPPED_CALL,
          });
        }

        return;

      case "completed":
        this.outcomeValue = event.outcome;
        this.truncatedValue = event.truncated;
        this.finalTextValue = event.text.length > 0 ? event.text : this.finalTextValue;

        this.emitCompleted({
          steps: event.steps,
          toolCalls: event.toolCalls,
          ...(event.inputTokens === undefined ? {} : { inputTokens: event.inputTokens }),
          ...(event.outputTokens === undefined ? {} : { outputTokens: event.outputTokens }),
          ...(event.outcome === "step-limit" ? { message: `The assistant reached its step limit (${this.dependencies.stepLimit}). Narrow the request.` } : {}),
        });

        return;

      case "cancelled":
        this.emitCancelled();

        return;

      case "error":
        this.handleFatalError(new Error(event.message));

        return;

      // Remote MCP tools run inside Pi, so these events are their only chat activity. Droppy's own tools are emitted by
      // the executor and must not be told twice.
      case "tool-start":
        if (McpToolName.isNamespaced(event.toolName)) {
          this.externalToolRequested(event.toolName, event.toolCallId, event.input);
        }

        return;

      case "tool-end":
        if (McpToolName.isNamespaced(event.toolName)) {
          this.externalToolEnded({
            toolName: event.toolName,
            toolCallId: event.toolCallId,
            isError: event.isError,
            ...(event.isError ? { output: event.output ?? "the remote MCP tool call failed" } : {}),
            ...(!event.isError && event.output !== undefined ? { output: event.output } : {}),
            ...(event.summary === undefined ? {} : { summary: event.summary }),
            // A remote server's `readOnlyHint` is opt-in; when it is missing the call is treated as a mutation.
            readOnly: event.mcpReadOnly === true,
            ...(event.files === undefined ? {} : { files: event.files }),
          });
        }

        return;

      default:
        return;
    }
  }
}
