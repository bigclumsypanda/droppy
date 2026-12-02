export interface CompanionFrame
{
  /** Seconds: it runs faster while Droppy thinks and stands still with reduced motion. */
  readonly time: number;
  /** The user's or its own, smoothed, 0..1. */
  readonly level: number;
  readonly ripple: number;
  /** 0 Droppy's own color, 1 the listening color. */
  readonly hue: number;
  /** 0..1. */
  readonly swirl: number;
  readonly lift: number;
  /** 1 at rest. */
  readonly stretch: number;
  /** Radians. */
  readonly yaw: number;
  readonly pitch: number;
  readonly roll: number;
  /** 1 at rest, 0 mid-blink. */
  readonly eyes: number;
  /** 0..1. */
  readonly mouth: number;
  /** `CompanionExpression`. */
  readonly smile: number;
  readonly joy: number;
  readonly slant: number;
  readonly blush: number;
  readonly round: number;
  /** A wink, or an eye a feeling holds narrowed, 0..1. */
  readonly wink: number;
  /** `CompanionExpression`. */
  readonly lid: number;
  readonly glare: number;
  readonly flush: number;
  readonly queasy: number;
  readonly pale: number;
  readonly grimace: number;
  readonly bare: number;
  /** `CompanionExpression`. */
  readonly brow: number;
  readonly raise: number;
  readonly tears: number;
  readonly hearts: number;
  readonly gape: number;
}
