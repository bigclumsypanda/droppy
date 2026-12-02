import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";

export interface DocumentChatUserMetadata
{
  readonly attachments: readonly ChatAttachmentRef[];
  /** News for the agent, not the user's words. */
  readonly notice?: boolean;
}
