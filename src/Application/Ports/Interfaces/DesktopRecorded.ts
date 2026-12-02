import type { DesktopFrames } from "./DesktopFrames";

/** The frames kept since the last look, on one sheet. */
export interface DesktopRecorded
{
  /** `times` in milliseconds after the first frame. */
  readonly sheet: DesktopFrames;
  /** Milliseconds. */
  readonly newestAgo: number;
  /** Changed frames that fell out before this look (only the latest are kept). */
  readonly dropped: number;
}
