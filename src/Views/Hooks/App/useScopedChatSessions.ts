import { useCallback, useEffect, useMemo, useState } from "react";

import { ChatTitleNamer } from "@/Application/Chat/Messages/ChatTitleNamer";
import { ChatTitleWriter } from "@/Application/Chat/Messages/ChatTitleWriter";
import { ScopedChatStore } from "@/Application/Chat/Persistence/ScopedChatStore";
import type { ChatAttachmentSourceRepository } from "@/Application/Persistence/Interfaces/ChatAttachmentSourceRepository";
import type { ChatRepository } from "@/Application/Persistence/Interfaces/ChatRepository";
import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import type { DraftTextFeed } from "@/Views/Models/Chat/Navigation/DraftTextFeed";

import type { ScopedChatSessions } from "./Interfaces/ScopedChatSessions";

/**
 * `restoredToken` is separate from `revision` on purpose: only an unarchive performed outside the chat runtime has to
 * re-list the threads, and tying that to every session write would reload the list while the user renames or creates
 * chats in it.
 */
export function useScopedChatSessions(
  chat: ChatRepository,
  sources: ChatAttachmentSourceRepository | null = null,
  titles: Pick<SpeechPort, "writeChatTitle"> | null = null,
  drafts: Pick<DraftTextFeed, "onSent"> | null = null,
  onChatCreated: ((chatId: string) => void) | null = null,
): ScopedChatSessions
{
  const [revision, setRevision] = useState(0);
  const [restoredToken, setRestoredToken] = useState(0);
  const writer = useMemo(() => (titles === null ? null : new ChatTitleWriter(titles)), [titles]);

  // A new chat's first message starts its title the moment it is sent, before the chat is kept.
  useEffect(() => drafts?.onSent((text) => writer?.prepare(text)), [drafts, writer]);

  const store = useMemo(() => {
    const created: ScopedChatStore = new ScopedChatStore(chat, {
      onSessionsChanged: () => setRevision((current) => current + 1),
      onChatCreated: (session) => onChatCreated?.(session.id),
      onFirstRequest: (session, request) => {
        void writer?.write(request).then((title) => title === null ? null : created.writeTitle(session.scope, session.id, title, ChatTitleNamer.defaultTitle(request, 1)));
      },
    }, sources);

    return created;
  }, [chat, onChatCreated, sources, writer]);

  const markRestored = useCallback((): void => setRestoredToken((current) => current + 1), []);

  return useMemo(() => ({ store, revision, restoredToken, markRestored }), [markRestored, restoredToken, revision, store]);
}
