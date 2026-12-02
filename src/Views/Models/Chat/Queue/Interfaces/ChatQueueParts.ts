import type { CompleteAttachment, PendingAttachment } from "@assistant-ui/react";

import type { ChatQueue } from "../ChatQueue";
import type { TurnConductor } from "../TurnConductor";

export interface ChatQueueParts
{
  readonly queue: ChatQueue;
  readonly prepare: (attachment: PendingAttachment) => Promise<CompleteAttachment>;
  readonly conductor: TurnConductor;
}
