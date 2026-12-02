import type { ScopedChatSession } from "./ScopedChatSession";

export interface ChatStoreEvents
{
  readonly onSessionsChanged?: (projectId: string) => void;
  /** The moment its row exists, before its first message is kept. */
  readonly onChatCreated?: (session: ScopedChatSession) => void;
  readonly onMessagesChanged?: (chatId: string) => void;
  /** Its words are the title until a better one is written. */
  readonly onFirstRequest?: (session: ScopedChatSession, request: string) => void;
}
