import type { WindowResizeDirection } from "./WindowResizeDirection";
import type { WindowSize } from "./WindowSize";

export interface WindowControlsPort
{
  minimizeWindow(): Promise<void>;
  startDraggingWindow(): Promise<void>;
  startResizeDraggingWindow(direction: WindowResizeDirection): Promise<void>;
  toggleMaximizeWindow(): Promise<void>;
  setWindowMaximizable(maximizable: boolean): Promise<void>;
  setWindowResizable(resizable: boolean): Promise<void>;
  setWindowMaximized(maximized: boolean): Promise<void>;
  setWindowFullscreen(fullscreen: boolean): Promise<void>;
  setWindowSize(size: WindowSize): Promise<void>;
  /**
   * The window starts hidden (tauri.conf.json) so its transparent frame never flashes the desktop while the shell
   * boots. Idempotent.
   */
  showWindow(): Promise<void>;
  closeWindow(): Promise<void>;
  /** A native page zoom keeps pointer, layout and canvas coordinates in one CSS pixel space, which CSS `zoom` would not. */
  setWebviewZoom(scale: number): Promise<void>;
  isWindowMaximized(): Promise<boolean>;
  /** One-shot probe; `watchWindowFocused` follows the changes. */
  isWindowFocused(): Promise<boolean>;
  /** Neither hidden (the tray) nor minimized; it may be behind others. */
  isWindowOnScreen(): Promise<boolean>;
  watchWindowMaximized(listener: (maximized: boolean) => void): Promise<() => void>;
  watchWindowFullscreen(listener: (fullscreen: boolean) => void): Promise<() => void>;
  watchWindowFocused(listener: (focused: boolean) => void): Promise<() => void>;
}
