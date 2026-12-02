import type { Message } from "@earendil-works/pi-ai";

import { PI_COMPACTION } from "../Config/PiCompactionConfig";

/**
 * Tool results cut to a readable length, pictures named not sent, reasoning left out (after pi's
 * `serializeConversation`).
 */
export class PiConversationText
{
  static of(messages: readonly Message[]): string
  {
    return messages.map((message) => PiConversationText.line(message)).filter((line) => line.length > 0).join("\n\n");
  }

  private static line(message: Message): string
  {
    switch (message.role) {
      case "user":
        return `[User]: ${PiConversationText.content(message.content)}`;
      case "toolResult":
        return `[Tool result]: ${PiConversationText.cut(PiConversationText.content(message.content))}`;

      case "assistant": {
        const text = message.content.flatMap((part) => part.type === "text" ? [part.text] : []).join("\n").trim();
        const calls = message.content.flatMap((part) => part.type === "toolCall" ? [`${part.name}(${JSON.stringify(part.arguments)})`] : []);

        return [text.length === 0 ? "" : `[Assistant]: ${text}`, calls.length === 0 ? "" : `[Assistant tool calls]: ${calls.join("; ")}`].filter((line) => line.length > 0).join("\n");
      }

      default:
        return "";
    }
  }

  private static content(content: string | readonly { readonly type: string; readonly text?: string }[]): string
  {
    if (typeof content === "string") {
      return content;
    }

    return content.map((part) => part.type === "text" ? part.text ?? "" : `[${part.type}]`).join("\n");
  }

  private static cut(text: string): string
  {
    const most = PI_COMPACTION.toolResultChars;

    return text.length <= most ? text : `${text.slice(0, most)}\n[... ${text.length - most} more characters truncated]`;
  }
}
