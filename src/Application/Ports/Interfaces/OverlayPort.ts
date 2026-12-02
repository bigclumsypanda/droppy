import type { CompanionSpot } from "./CompanionSpot";
import type { DroppyDrag } from "./DroppyDrag";
import type { DroppyFrame } from "./DroppyFrame";
import type { DroppySettings } from "./DroppySettings";
import type { DroppyShape } from "./DroppyShape";
import type { PlacedMark } from "./PlacedMark";

export type DroppyRequest = "press" | "poke" | "stop" | "takeover" | "open" | "hide" | "observer" | "record" | "screenshot";

/** Held on screen whatever the setting: it comments on the screen, or answers what was asked from the launcher. */
export type DroppyHold = "observer" | "answer";

/**
 * The main window feeds Droppy's window and hears its requests; Droppy's window shows frames and sends requests.
 * Each method says which side calls it.
 */
export interface OverlayPort
{
  /** While Droppy is in the background. */
  setFloatingDroppy(enabled: boolean): Promise<void>;
  /** Main window: Droppy (or Esc during a control session) asks for something. */
  onDroppyRequest(listener: (request: DroppyRequest) => void): Promise<() => void>;
  /** Main window: frames are sent only while it is shown. */
  onDroppyShown(listener: (shown: boolean) => void): Promise<() => void>;
  /** Main window: fire and forget. */
  feedDroppy(frame: DroppyFrame): void;
  /** Droppy's window. */
  onDroppyFrame(listener: (frame: DroppyFrame) => void): Promise<() => void>;
  /** Droppy's window: whether the agent drives the desktop now. */
  onDesktopControl(listener: (controlling: boolean) => void): Promise<() => void>;
  /** The glow's window: a place to ring for a moment, in its CSS pixels. */
  onHighlight(listener: (place: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }) => void): Promise<() => void>;
  /** The glow's window: in its CSS pixels; none wipes them. */
  onMarks(listener: (marks: readonly PlacedMark[]) => void): Promise<() => void>;
  /** Droppy's window: in its CSS pixels, wherever on the screen the pointer is (while Droppy is shown). */
  onDroppyPointer(listener: (pointer: { readonly x: number; readonly y: number }) => void): Promise<() => void>;
  /** Droppy's window. */
  askMainWindow(request: DroppyRequest): Promise<void>;
  /** Droppy's window. */
  dragDroppy(): Promise<void>;
  /** Main window: holds Droppy on screen while the main window is away, whatever the setting, or lets go. */
  holdDroppy(hold: DroppyHold, on: boolean): Promise<void>;
  /** Main window: null when the page shows none; the floating Droppy lands there. */
  tellCompanionSpot(spot: CompanionSpot | null): Promise<void>;
  /** Droppy's window: only there does the window take the mouse; around it clicks go through. */
  setDroppyShapes(shapes: readonly DroppyShape[]): Promise<void>;
  /** Droppy's window: at the pointer (a right click). */
  showDroppyMenu(): Promise<void>;
  /** Main window: the saved choices, applied. */
  configureDroppy(settings: DroppySettings): Promise<void>;
  /** Droppy's window: asked when its page starts, which may be after they were told. */
  droppySettings(): Promise<DroppySettings>;
  /** Both windows. */
  onDroppySettings(listener: (settings: DroppySettings) => void): Promise<() => void>;
  /** Droppy's window: it landed on the main window's companion and fades out meanwhile. */
  onDroppyLanding(listener: () => void): Promise<() => void>;
  /** Droppy's window: CSS pixels a second (0, 0 once it stands). */
  onDroppyMotion(listener: (velocity: { readonly x: number; readonly y: number }) => void): Promise<() => void>;
  /** Droppy's window: while the user carries it, CSS pixels a second (smoothed, a few dozen times a second); null once let go. */
  onDroppyCarry(listener: (velocity: { readonly x: number; readonly y: number } | null) => void): Promise<() => void>;
  /** Main window: the user takes Droppy (null) and lets it go. */
  onDroppyDrag(listener: (drag: DroppyDrag | null) => void): Promise<() => void>;
}
