import type { SystemMessage } from "@earendil-works/pi-ai";

export interface PiTurnReplayContext
{
  /** Null when an earlier turn sent it. */
  readonly leading: SystemMessage | null;
  readonly droppedTurns: number;
}
