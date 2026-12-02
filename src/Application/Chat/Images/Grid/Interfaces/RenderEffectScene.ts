/**
 * `artwork` is where the artwork sits in the output (pixels), `viewBox` the frame region it shows. Effects that add
 * margins move `artwork`; frame unit → pixel is `artwork.x + (value - viewBox.minX) × artwork.width / viewBox.width`.
 */
export interface RenderEffectScene
{
  readonly svg: string;
  readonly width: number;
  readonly height: number;
  readonly artwork: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  readonly viewBox: { readonly minX: number; readonly minY: number; readonly width: number; readonly height: number };
}
