import type { DesktopShot } from "./DesktopShot";

export interface LauncherAsked
{
  readonly text: string;
  readonly newChat: boolean;
  readonly picture: DesktopShot | null;
  /** Null when none was asked or it came. */
  readonly pictureError: string | null;
}
