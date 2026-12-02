/** As the user set it; `ObserverTuning` is what the agent reads. */
export interface ObserverPreference
{
  /** Pixels. */
  readonly pictureSide: number;
  /** Pixels. */
  readonly storyboardSide: number;
  readonly frames: number;
  readonly framesPerSecond: number;
  /** Percent of the screen that must change for a look. */
  readonly sensitivity: number;
  /** Seconds after which a wait that saw no change answers. */
  readonly quietSeconds: number;
  /** Seconds between batches of what is heard from the computer. */
  readonly soundSeconds: number;
  /** The latest pictures kept whole in requests (all screen work, not only observer mode). */
  readonly picturesKept: number;
  readonly recordPerSecond: number;
  /** The latest changed frames kept for each look. */
  readonly recordFrames: number;
  /** Pixels. */
  readonly recordSide: number;
}
