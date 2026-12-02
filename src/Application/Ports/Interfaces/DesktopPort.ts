import type { DesktopClipboard } from "../Types/DesktopClipboard";
import type { DesktopAfter } from "./DesktopAfter";
import type { DesktopFrames } from "./DesktopFrames";
import type { DesktopGlance } from "./DesktopGlance";
import type { DesktopLook } from "./DesktopLook";
import type { DesktopMark } from "./DesktopMark";
import type { DesktopRecorded } from "./DesktopRecorded";
import type { DesktopShot } from "./DesktopShot";
import type { DesktopWindow } from "./DesktopWindow";
import type { DesktopWindowDone } from "./DesktopWindowDone";
import type { DesktopWindowRequest } from "./DesktopWindowRequest";

/** `window` names a window by its title or program, in part. */
export interface DesktopPort
{
  desktopLook(request: { readonly window?: string; readonly find?: string; readonly limit?: number }): Promise<DesktopLook>;
  desktopFocus(window: string): Promise<DesktopWindow>;
  /** By the number in the last look, or by words or a menu path (`View > Show > Hidden items`). */
  /** `with` holds keys through a click ("ctrl", "shift"). */
  desktopAct(request: { readonly number?: number; readonly name?: string; readonly action: string; readonly text?: string; readonly with?: string }): Promise<string>;
  desktopKeys(request: { readonly keys?: string; readonly text?: string; readonly via?: "keys" | "paste"; readonly layout?: string }): Promise<string>;
  desktopPointer(request: {
    readonly x: number;
    readonly y: number;
    readonly action: string;
    readonly toX?: number;
    readonly toY?: number;
    readonly amount?: number;
    readonly zoomed?: boolean;
    readonly with?: string;
  }): Promise<string>;
  /** No marks wipes them; answers what was drawn. */
  desktopMark(request: { readonly marks: readonly DesktopMark[] }): Promise<string>;
  /**
   * Droppy steps aside and stays on screen. With `hands` (mouse or keys) the glow lights with its label and Esc stops
   * the agent; looking needs no more than that.
   */
  desktopBeginControl(hands: boolean): Promise<void>;
  /** The glow goes and what was in front comes back. */
  desktopEndControl(): Promise<void>;
  /**
   * Base64 JPEG, at most `maxSide` on its longest side; `numbered` also sets whether the pictures after the next actions
   * carry numbers. `region` (left, top, right, bottom in the last picture's pixels) is that part up close, enlarged;
   * `desktopPointer` aims in it with `zoomed`.
   */
  desktopShot(request: {
    readonly window?: string;
    readonly numbered?: boolean;
    readonly maxSide?: number;
    readonly region?: readonly [number, number, number, number];
  }): Promise<DesktopShot>;
  /**
   * Waits at most `maxMs` until the window settles (the one in front when it is gone), then reads and pictures it off
   * the same frame.
   */
  desktopAfter(request: { readonly window?: string; readonly maxMs?: number; readonly maxSide?: number }): Promise<DesktopAfter>;
  /** `screen`: the screen under the pointer, nothing brought forward (observer mode's storyboard). */
  desktopFrames(request: { readonly window?: string; readonly screen?: boolean; readonly count?: number; readonly everyMs?: number; readonly maxSide?: number }): Promise<DesktopFrames>;
  /** Nothing brought forward. */
  desktopGlance(request: { readonly maxSide?: number }): Promise<DesktopGlance>;
  /** Every `everyMs`, frames at most `side` pixels, the latest `frames` that changed kept; runs until stopped. */
  desktopRecordStart(request: { readonly everyMs: number; readonly side: number; readonly frames: number }): Promise<void>;
  /** The frames kept since the last look; null when the screen did not change. */
  desktopRecordTake(request: { readonly maxSide: number }): Promise<DesktopRecorded | null>;
  desktopRecordStop(): Promise<void>;
  /** Front first. */
  desktopWindows(): Promise<readonly DesktopWindow[]>;
  /** Answers where the window stands now. */
  desktopWindow(request: DesktopWindowRequest): Promise<DesktopWindowDone>;
  /** By its name as the system shows it, or a path; waits for its window. */
  desktopOpenApp(request: { readonly name?: string; readonly path?: string; readonly args?: string; readonly cwd?: string }): Promise<DesktopWindowDone>;
  desktopClipboardRead(): Promise<DesktopClipboard>;
  desktopClipboardWrite(request: { readonly text?: string; readonly files?: readonly string[] }): Promise<void>;
}
