import type { DesktopWindow } from "./DesktopWindow";

export interface DesktopWindowDone
{
  readonly done: string;
  readonly window: DesktopWindow | null;
}
