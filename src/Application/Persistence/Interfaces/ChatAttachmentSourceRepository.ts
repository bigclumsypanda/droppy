import type { ChatAttachmentSourceRecord } from "./ChatAttachmentSourceRecord";

export interface ChatAttachmentSourceRepository
{
  save(sessionId: string, source: ChatAttachmentSourceRecord, createdAt: string): Promise<void>;
  get(sessionId: string, attachmentId: string): Promise<ChatAttachmentSourceRecord | null>;
  /** A copied chat (Save As branch) gets its own copy of every source. */
  copy(fromSessionId: string, toSessionId: string): Promise<void>;
  deleteForSession(sessionId: string): Promise<void>;
}
