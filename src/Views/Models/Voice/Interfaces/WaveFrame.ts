export interface WaveFrame
{
  /** Seconds. */
  readonly time: number;
  /** 0 gone, 1 at its level (a little over while it sloshes). */
  readonly presence: number;
  /** Per second; negative while falling. */
  readonly speed: number;
  /** 0..1, smoothed. */
  readonly level: number;
  /** 0 the user's, 1 Droppy's. */
  readonly tone: number;
  /** 0..1, and where along the surface (0..1). */
  readonly reach: number;
  readonly reachAt: number;
}
