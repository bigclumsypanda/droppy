import type { CompleteAttachment } from "@assistant-ui/react";

export interface OutgoingMessage
{
  readonly text: string;
  readonly attachments: readonly CompleteAttachment[];
  /** News for the agent, not the user's words. */
  readonly notice?: boolean;
}
