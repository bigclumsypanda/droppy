import type { DesktopWindow } from "./DesktopWindow";

/** Controls as numbered lines (`#7 button "Save"`), and the other windows open. */
export interface DesktopLook
{
  readonly look: {
    readonly window: DesktopWindow;
    readonly text: string;
    readonly numbered: number;
    /** How many a look narrowed by `find` shows (all without `find`). */
    readonly matched?: number;
    /** How many more there were than it could hold. */
    readonly more: number;
  };
  readonly windows: readonly DesktopWindow[];
}
