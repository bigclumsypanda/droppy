import type { ChatMessageInput } from "./ChatMessageInput";
import type { ChatMessageRecord } from "./ChatMessageRecord";
import type { ChatSessionInput } from "./ChatSessionInput";
import type { ChatSessionRecord } from "./ChatSessionRecord";
import type { ChatToolEventInput } from "./ChatToolEventInput";
import type { ChatToolEventRecord } from "./ChatToolEventRecord";

export interface ChatRepository
{
  createSession(input: ChatSessionInput): Promise<void>;
  getSession(id: string): Promise<ChatSessionRecord | null>;
  renameSession(id: string, title: string, updatedAt: string): Promise<void>;
  listScopedSessions(projectId: string, includeArchived?: boolean): Promise<readonly ChatSessionRecord[]>;
  /** `archivedScope` is a JSON envelope with the archive time; null clears it. History and attachments are kept. */
  setArchivedScope(id: string, archivedScope: string | null, updatedAt: string): Promise<void>;
  /** Atomic with its tool events; rolls back completely if any step fails. */
  commitMessage(sessionId: string, message: ChatMessageInput, sessionUpdatedAt?: string): Promise<void>;
  /** Atomic with its tool events (streaming persistence); never touches other messages or files. */
  updateMessage(messageId: string, content: string, toolEvents: readonly ChatToolEventInput[], sessionUpdatedAt?: string): Promise<void>;
  listMessages(sessionId: string): Promise<readonly ChatMessageRecord[]>;
  /** Newest first. Also Droppy's answers that hold messages the user wrote or said while it worked (a `steered` block). */
  listUserMessages(projectId: string, limit: number): Promise<readonly ChatMessageRecord[]>;
  listToolEvents(messageId: string): Promise<readonly ChatToolEventRecord[]>;
  /** The chat's own companion preset, if it has one, kept again under the copy's id. */
  copyCompanion(fromChatId: string, toChatId: string): Promise<void>;
  /** Messages and tool events cascade. */
  deleteSession(id: string): Promise<void>;
}
