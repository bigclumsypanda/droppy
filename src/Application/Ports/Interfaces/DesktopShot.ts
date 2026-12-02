import type { DesktopShotFrame } from "./DesktopShotFrame";

/** Base64 JPEG; `frame` for one the pointer aims at. */
export interface DesktopShot
{
  readonly data: string;
  readonly width: number;
  readonly height: number;
  readonly frame?: DesktopShotFrame;
}
