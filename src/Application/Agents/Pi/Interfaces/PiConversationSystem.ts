import type { SystemMessage } from "@earendil-works/pi-ai";

/**
 * Providers check that the instructions and tools a conversation opened with stay what they were: the opening message is
 * sent unchanged on every run, and what changed since goes as an update before the new prompt.
 */
export interface PiConversationSystem
{
  readonly leading: SystemMessage;
  /** So its saved turn keeps the opening message. */
  readonly opens: boolean;
  /** Tool changes are added to it by the agent. */
  readonly update: SystemMessage | null;
}
