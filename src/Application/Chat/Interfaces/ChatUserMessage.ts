import type { ChatAttachmentRef } from "./ChatAttachmentRef";

export interface ChatUserMessage
{
  readonly id: string;
  readonly role: "user";
  readonly text: string;
  readonly attachments: readonly ChatAttachmentRef[];
  readonly createdAt: string;
  /** News for the agent (a job ended, a reminder came due), not the user's words: never a request on the whiteboard. */
  readonly notice?: boolean;
}
