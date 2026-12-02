import type { ViewBox } from "./ViewBox";

export interface SvgCanvas
{
  viewBox: ViewBox;
  width: number;
  height: number;
  preserveAspectRatio: string;
  units: string;
}
