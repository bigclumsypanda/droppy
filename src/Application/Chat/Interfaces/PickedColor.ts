/** Null where transparent (alpha 0) or outside what the magnifier can see. */
export interface PickedColor
{
  readonly x: number;
  readonly y: number;
  readonly hex: string | null;
  /** 0–1, only when the pixel is not fully opaque. */
  readonly alpha?: number;
  /** Only when the point lies inside the view. */
  readonly mark?: number;
}
