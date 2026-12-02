import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";

export interface ChatAttachmentEntry
{
  readonly ref: ChatAttachmentRef;
  /** True for the message this turn answers. */
  readonly current: boolean;
}
