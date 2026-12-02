export interface OrbFrame
{
  readonly time: number;
  readonly ripple: number;
  readonly glow: number;
  /** 0 Droppy's own color, 1 the listening tint. */
  readonly hue: number;
  readonly thinking: boolean;
}
