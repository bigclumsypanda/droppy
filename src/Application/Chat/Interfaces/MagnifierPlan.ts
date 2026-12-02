import type { PictureRegion } from "./PictureRegion";
import type { PictureSize } from "./PictureSize";

export interface MagnifierPlan
{
  /** In the picture's own pixels (an SVG: viewBox units from its corner). */
  readonly crop: PictureRegion;
  readonly output: PictureSize;
  readonly crisp: boolean;
  /** In the coordinates the region was asked in. */
  readonly region: PictureRegion;
  /** Output pixels per unit of `region`. */
  readonly zoom: number;
}
