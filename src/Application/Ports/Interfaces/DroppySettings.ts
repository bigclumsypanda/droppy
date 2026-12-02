/** Pinned: it moves only when dragged. */
export interface DroppySettings
{
  readonly pinned: boolean;
  /** Percent of the normal size (`DROPPY_SIZES`). */
  readonly size: number;
  /** Captures show Droppy and the glow (the agent's own pictures too). */
  readonly recorded: boolean;
}
