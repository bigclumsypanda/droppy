import type { DesktopLook } from "./DesktopLook";
import type { DesktopShot } from "./DesktopShot";

/** Read and pictured off the same frame once the window settled (no shot when minimized). */
export interface DesktopAfter extends DesktopLook
{
  /** With a ring where the pointer acted. */
  readonly shot: DesktopShot | null;
}
