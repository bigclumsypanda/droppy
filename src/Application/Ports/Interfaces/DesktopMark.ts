import type { DesktopMarkColor } from "../Types/DesktopMarkColor";
import type { DesktopMarkShape } from "../Types/DesktopMarkShape";

/**
 * Placed in the last picture's pixels (the last close-up when `zoomed`), or around a thing's number `n` from the last
 * look.
 */
export interface DesktopMark
{
  readonly shape: DesktopMarkShape;
  readonly x?: number;
  readonly y?: number;
  readonly width?: number;
  readonly height?: number;
  readonly toX?: number;
  readonly toY?: number;
  readonly n?: number;
  /** The number a step bubble shows. */
  readonly number?: number;
  readonly text?: string;
  readonly color?: DesktopMarkColor;
  readonly fill?: boolean;
  readonly zoomed?: boolean;
}
