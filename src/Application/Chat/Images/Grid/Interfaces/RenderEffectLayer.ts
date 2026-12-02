export interface RenderEffectLayer
{
  readonly id: string;
  readonly name: string;
  /** 1 = a direct child of what is rendered. */
  readonly depth: number;
  readonly bounds: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
}
