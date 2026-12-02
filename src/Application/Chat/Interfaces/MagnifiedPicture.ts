import type { MagnifierGrid } from "./MagnifierGrid";
import type { PickedColor } from "./PickedColor";
import type { PictureColor } from "./PictureColor";
import type { PictureRegion } from "./PictureRegion";
import type { PictureSize } from "./PictureSize";

export interface MagnifiedPicture
{
  readonly mediaType: string;
  readonly dataBase64: string;
  /** Kept inside the picture. */
  readonly region: PictureRegion;
  /** In the same coordinates. */
  readonly picture: PictureSize;
  /** Rulers come on top of it. */
  readonly shown: PictureSize;
  /** Image pixels per unit of `region`. */
  readonly zoom: number;
  /** Largest share first. */
  readonly colors: readonly PictureColor[];
  /** Share of the region (0–1). */
  readonly transparent: number;
  readonly picked: readonly PickedColor[];
  readonly grid: MagnifierGrid | null;
}
