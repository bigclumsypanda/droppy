import { MentionDirectiveCodec } from "@/Domain/Mention/MentionDirectiveCodec";
import type { ScopedChatSession } from "../Interfaces/ScopedChatSession";

import { ATTACHMENT_MENTION_TYPE } from "../Mentions/Config/AttachmentMentionConfig";

/**
 * The first request (truncated, one line), else a sequence label; explicit renames win. Mentions show as their
 * `@label`, never the stored `:type[label]{id}` payload.
 */
export class ChatTitleNamer
{
  static plain(request: string): string
  {
    return MentionDirectiveCodec.toPlainText(request, [ATTACHMENT_MENTION_TYPE]).replace(/\s+/g, " ").trim();
  }

  static defaultTitle(firstRequest: string | null, sequence: number, fallbackPrefix = "Chat"): string
  {
    const cleaned = ChatTitleNamer.plain(firstRequest ?? "");

    if (cleaned.length > 0) {
      return cleaned.length > 48 ? `${cleaned.slice(0, 47)}…` : cleaned;
    }

    return `${fallbackPrefix} ${sequence}`;
  }

  static nextTitle(session: Pick<ScopedChatSession, "title" | "renamed">, firstRequest: string, fallbackPrefix = "Chat"): string | null
  {
    if (session.renamed) {
      return null;
    }

    const next = ChatTitleNamer.defaultTitle(firstRequest, 1, fallbackPrefix);

    return next === session.title ? null : next;
  }
}
