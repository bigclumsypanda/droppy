import type { ChatMessageRecord } from "@/Application/Persistence/Interfaces/ChatMessageRecord";
import type { ChatRepository } from "@/Application/Persistence/Interfaces/ChatRepository";
import { MentionDirectiveCodec } from "@/Domain/Mention/MentionDirectiveCodec";

import { ATTACHMENT_MENTION_TYPE } from "../Mentions/Config/AttachmentMentionConfig";

import { ChatAssistantBlockCodec } from "../Persistence/ChatAssistantBlockCodec";
import { ChatUserEnvelopeCodec } from "../Persistence/ChatUserEnvelopeCodec";

/**
 * The chat's own requests newest first, then the project's other chats', each once. Read from stored chats, so a
 * deleted chat takes its requests with it. Attachment chips are left out (they would point at nothing); what Droppy
 * sent itself (`[…]` first) is not recalled; messages said during a turn are the user's.
 */
export class ChatPromptHistory
{
  static async load(chat: Pick<ChatRepository, "listUserMessages">, input: { readonly projectId: string; readonly chatId: string | null; readonly limit: number }): Promise<readonly string[]>
  {
    const messages = await chat.listUserMessages(input.projectId, input.limit * 2);
    const own = messages.filter((message) => message.sessionId === input.chatId);
    const others = messages.filter((message) => message.sessionId !== input.chatId);
    const texts = [...own, ...others].flatMap((message) => ChatPromptHistory.requests(message)).map((text) => ChatPromptHistory.clean(text));

    return [...new Set(texts.filter((text) => text.length > 0 && !/^\[[^\]\n]+\]/u.test(text)))].slice(0, input.limit);
  }

  /** Newest first; news for the agent is not a request. */
  private static requests(message: ChatMessageRecord): readonly string[]
  {
    if (message.role === "user") {
      const parsed = ChatUserEnvelopeCodec.parse(message.content);

      return parsed.notice ? [] : [parsed.text];
    }

    try {
      const blocks = ChatAssistantBlockCodec.sanitize((JSON.parse(message.content) as { readonly blocks?: unknown }).blocks) ?? [];

      return blocks.flatMap((block) => (block.type === "steered" && !block.notice ? [block.text] : [])).reverse();
    } catch {
      return [];
    }
  }

  /** Attachment chips out, other mentions kept. */
  static clean(text: string): string
  {
    let cleaned = text;

    for (const match of [...MentionDirectiveCodec.matchAll(text)].reverse()) {
      if (match.type === ATTACHMENT_MENTION_TYPE) {
        cleaned = cleaned.slice(0, match.start) + cleaned.slice(match.start + match.length);
      }
    }

    return cleaned.replace(/[ \t]{2,}/gu, " ").trim();
  }
}
