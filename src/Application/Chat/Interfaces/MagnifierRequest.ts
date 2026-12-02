import type { PicturePoint } from "./PicturePoint";
import type { PictureRegion } from "./PictureRegion";
import type { PictureSize } from "./PictureSize";

export interface MagnifierRequest
{
  /** Null for the whole picture. */
  readonly region: PictureRegion | null;
  /** The size `region` and `pick` are given in; the picture's own pixels without it. */
  readonly space?: PictureSize;
  readonly grid?: boolean;
  readonly pick?: readonly PicturePoint[];
}
