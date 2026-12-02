import type { AgentMessage } from "@earendil-works/pi-agent-core";

import { PI_PICTURES } from "../Config/PiPictureConfig";

/**
 * The latest pictures go whole, older ones as a line, left out a few at a time so the cached beginning changes rarely.
 * A screen picture goes as soon as a later action answered with a new one (clicks in a row leave only the last). Both
 * only ever leave more out. Pictures the user attached are never left out.
 */
export class PiPictureBudget
{
  static trim(messages: AgentMessage[], keep: number = PI_PICTURES.keep, step: number = PI_PICTURES.step): AgentMessage[]
  {
    const total = messages.reduce((count, message) => count + PiPictureBudget.pictures(message), 0);
    const lastAction = PiPictureBudget.lastAction(messages);
    // Counted over every picture, stale ones too: leaving one out as stale never brings an older one back.
    let left = Math.floor(Math.max(0, total - keep) / step) * step;

    if (left === 0 && lastAction < 0) {
      return messages;
    }

    return messages.map((message, index) => {
      if (PiPictureBudget.pictures(message) === 0 || !("role" in message) || message.role !== "toolResult") {
        return message;
      }

      const stale = index < lastAction && PI_PICTURES.screens.has(message.toolName);

      if (left === 0 && !stale) {
        return message;
      }

      return {
        ...message,
        content: message.content.map((block) => {
          if (block.type !== "image") {
            return block;
          }

          const counted = left > 0;

          left = Math.max(0, left - 1);

          // A stale picture keeps its line when the budget reaches it, so its text never changes again.
          if (stale) {
            return { type: "text" as const, text: PI_PICTURES.staleNote };
          }

          return counted ? { type: "text" as const, text: PI_PICTURES.note } : block;
        }),
      };
    });
  }

  private static pictures(message: AgentMessage): number
  {
    return "role" in message && message.role === "toolResult" ? message.content.filter((block) => block.type === "image").length : 0;
  }

  /** -1 when none did. */
  private static lastAction(messages: readonly AgentMessage[]): number
  {
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const message = messages[index]!;

      if ("role" in message && message.role === "toolResult" && PI_PICTURES.actions.has(message.toolName) && PiPictureBudget.pictures(message) > 0) {
        return index;
      }
    }

    return -1;
  }
}
