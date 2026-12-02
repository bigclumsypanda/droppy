/** Stale runs never reach the handler. */
export interface DroppyToolHandlerContext
{
  readonly contextKey: string;
  readonly signal?: AbortSignal;
  readonly isCurrent: () => boolean;
  /** A tool that does another's work (steps) refuses that part too. */
  readonly isDisabled?: (name: string) => boolean;
  /** Stopped by the user's new message (`TurnInterruption`), not by a stop. */
  readonly interrupted?: () => boolean;
}
