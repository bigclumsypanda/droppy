import type { AfterToolCallContext, AfterToolCallResult, AgentTurnContext } from "@earendil-works/pi-agent-core";
import type { AssistantMessage, ToolResultMessage } from "@earendil-works/pi-ai";

import { PI_REPEATED_FAILURE_HINT_AT } from "../Config/PiAgentLimits";

/**
 * Executed failures get a corrective hint from the second identical failure (`afterToolCall`). Every failure, schema
 * failures included, is counted at turn end.
 */
export class PiRepeatedFailureGuard
{
  private readonly failures = new Map<string, number>();

  hint(context: AfterToolCallContext): Promise<AfterToolCallResult | undefined>
  {
    if (!context.isError) {
      return Promise.resolve(undefined);
    }

    const first = context.result.content[0];
    const error = first !== undefined && first.type === "text" ? first.text : "";
    const seen = this.failures.get(PiRepeatedFailureGuard.key(context.toolCall.name, context.toolCall.arguments, error)) ?? 0;

    if (seen + 1 < PI_REPEATED_FAILURE_HINT_AT) {
      return Promise.resolve(undefined);
    }

    return Promise.resolve({
      content: [
        ...context.result.content,
        { type: "text", text: "You already made this exact call and it failed the same way. Do not repeat it: change the arguments, use another tool, or explain the problem to the user." },
      ],
    });
  }

  record(context: AgentTurnContext): void
  {
    for (const result of context.toolResults) {
      if (!result.isError) {
        continue;
      }

      const key = PiRepeatedFailureGuard.key(result.toolName, PiRepeatedFailureGuard.argumentsOf(context.message, result), PiRepeatedFailureGuard.errorText(result));
      this.failures.set(key, (this.failures.get(key) ?? 0) + 1);
    }
  }

  private static argumentsOf(message: AssistantMessage, result: ToolResultMessage): unknown
  {
    const call = message.content.find((block) => block.type === "toolCall" && block.id === result.toolCallId);

    return call?.type === "toolCall" ? call.arguments : null;
  }

  /** Only the original error counts, so the appended hint never makes a repeat look new. */
  private static errorText(result: ToolResultMessage): string
  {
    const first = result.content[0];

    return first !== undefined && first.type === "text" ? first.text : "";
  }

  private static key(toolName: string, args: unknown, error: string): string
  {
    return JSON.stringify([toolName, args, error]);
  }
}
