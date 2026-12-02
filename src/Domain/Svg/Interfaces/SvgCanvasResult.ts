import type { SvgCanvas } from "./SvgCanvas";

export interface SvgCanvasResult
{
  readonly canvas: SvgCanvas;
  readonly warnings: readonly string[];
}
