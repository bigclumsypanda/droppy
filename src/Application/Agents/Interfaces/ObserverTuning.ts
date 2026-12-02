/** The user's settings (Summon page), read at each use, so a change applies at once. */
export interface ObserverTuning
{
  /** Pixels. */
  readonly pictureSide: number;
  /** Pixels, shared by its frames. */
  readonly storyboardSide: number;
  /** Unless the agent asks for another count. */
  readonly frames: number;
  /** Unless the agent asks otherwise. */
  readonly framesPerSecond: number;
  /** 0..1 of the screen that must change before a look is worth sending. */
  readonly changedShare: number;
  /** Milliseconds a wait that saw no change takes, unless the agent asks otherwise. */
  readonly quietMs: number;
  /** Milliseconds. */
  readonly soundEveryMs: number;
  /** Recording on and on: milliseconds between frames. */
  readonly recordEveryMs: number;
  /** Recording on and on: the latest changed frames kept for the next look. */
  readonly recordFrames: number;
  /** Pixels (the sheet they go on is `storyboardSide`). */
  readonly recordSide: number;
}
