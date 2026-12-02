import type { DesktopMarkColor } from "../Types/DesktopMarkColor";
import type { DesktopMarkShape } from "../Types/DesktopMarkShape";

/** In the glow page's own CSS pixels. */
export interface PlacedMark
{
  readonly shape: DesktopMarkShape;
  readonly x: number;
  readonly y: number;
  readonly width?: number;
  readonly height?: number;
  readonly toX?: number;
  readonly toY?: number;
  readonly number?: number;
  readonly text?: string;
  readonly fill?: boolean;
  readonly color: DesktopMarkColor;
}
