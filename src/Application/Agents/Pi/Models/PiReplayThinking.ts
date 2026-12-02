import type { AgentTurnReplay } from "../../Interfaces/AgentTurnReplay";

/**
 * Providers sign reasoning over everything before it, so once earlier turns go as their words, the reasoning of whole
 * turns kept from before that change is left out: a deterministic cut from the oldest end, never a gap in the middle.
 */
export class PiReplayThinking
{
  static holds(replay: AgentTurnReplay, droppedTurns: number): boolean
  {
    return (replay.droppedTurns ?? 0) === droppedTurns;
  }

  static without(replay: AgentTurnReplay): AgentTurnReplay
  {
    return { ...replay, messages: replay.messages.map((message) => PiReplayThinking.withoutThinking(message)) };
  }

  private static withoutThinking(message: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>>
  {
    const content = message["content"];

    if (message["role"] !== "assistant" || !Array.isArray(content)) {
      return message;
    }

    const parts: readonly unknown[] = content;

    return { ...message, content: parts.filter((part) => !PiReplayThinking.isThinking(part)) };
  }

  private static isThinking(part: unknown): boolean
  {
    return typeof part === "object" && part !== null && (part as Record<string, unknown>)["type"] === "thinking";
  }
}
