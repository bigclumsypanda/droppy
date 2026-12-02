import type { ThreadAssistantMessagePart } from "@assistant-ui/react";

import type { SteeredMessage } from "@/Application/Agents/Interfaces/SteeredMessage";
import { STEERED_PART } from "../Config/DocumentChatSteeredConfig";

/** Kept as a `data` part where it came: after the calls before it, before the answer to it. */
export class DocumentChatSteeredPart
{
  static toPart(message: Pick<SteeredMessage, "id" | "text" | "notice">): ThreadAssistantMessagePart
  {
    return { type: "data", name: STEERED_PART, id: message.id, data: { text: message.text, notice: message.notice } };
  }

  /** null for any other part. */
  static read(part: { readonly type: string; readonly name?: unknown; readonly id?: unknown; readonly data?: unknown }): { readonly id: string; readonly text: string; readonly notice: boolean } | null
  {
    if (part.type !== "data" || part.name !== STEERED_PART) {
      return null;
    }

    const data = (part.data ?? {}) as { readonly text?: unknown; readonly notice?: unknown };

    return { id: typeof part.id === "string" ? part.id : "", text: typeof data.text === "string" ? data.text : "", notice: data.notice === true };
  }
}
