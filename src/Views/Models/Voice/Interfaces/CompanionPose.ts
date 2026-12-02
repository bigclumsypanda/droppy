export interface CompanionPose
{
  readonly ripple: number;
  readonly gain: number;
  readonly speed: number;
  /** 0 Droppy's own color, 1 the listening color. */
  readonly hue: number;
  readonly swirl: number;
  readonly eyes: number;
  /** Radians. */
  readonly roll: number;
  /** 0..1. */
  readonly attention: number;
}
