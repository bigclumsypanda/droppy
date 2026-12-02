import type { CompleteAttachment } from "@assistant-ui/react";

export interface QueuedMessage
{
  readonly id: string;
  readonly text: string;
  readonly attachments: readonly CompleteAttachment[];
  /** News for the agent (a background job ended, a reminder came due), not the user's words. */
  readonly notice?: boolean;
}
