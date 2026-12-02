/**
 * Suppresses the webview's own context menu (Back, Reload, Inspect…), in release builds too: WebKitGTK and WebView2
 * show it there. Editable fields keep theirs (Cut/Copy/Paste).
 */
export class NativeContextMenuGuard
{
  private static installed = false;

  /** Idempotent: repeated calls (hot reload, remount) add one listener at most. */
  static install(): void
  {
    if (NativeContextMenuGuard.installed || typeof document === "undefined") {
      return;
    }

    NativeContextMenuGuard.installed = true;

    document.addEventListener("contextmenu", (event) => {
      if (NativeContextMenuGuard.isEditable(event.target)) {
        return;
      }

      event.preventDefault();
    });
  }

  static isEditable(target: EventTarget | null): boolean
  {
    if (!(target instanceof HTMLElement)) {
      return false;
    }

    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
      return !target.disabled && !target.readOnly;
    }

    return target.isContentEditable;
  }
}
