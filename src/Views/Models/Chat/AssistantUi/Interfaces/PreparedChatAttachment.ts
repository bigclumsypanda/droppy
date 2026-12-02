import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";
import type { ChatAttachmentSourceRecord } from "@/Application/Persistence/Interfaces/ChatAttachmentSourceRecord";

/** The placeable form is what the agent tools read; null when it has none. */
export interface PreparedChatAttachment
{
  readonly attachment: ChatAttachmentRef;
  readonly source: ChatAttachmentSourceRecord | null;
}
