import { BROWSER_SHORTCUT_KEYS_ALONE, BROWSER_SHORTCUT_KEYS_WITH_MODIFIER } from "./BrowserShortcutConfig";

/**
 * Claims Ctrl+F, F3, Ctrl+G and Ctrl+P so WebView2 shows no Find bar or Print preview, in release builds too. Tauri 2
 * does not expose WebView2's switch for all browser keys, and that switch would also take zoom and the developer tools.
 */
export class BrowserShortcutGuard
{
  private static installed = false;

  /** Idempotent: repeated calls (hot reload, remount) add one listener at most. */
  static install(): void
  {
    if (BrowserShortcutGuard.installed || typeof document === "undefined") {
      return;
    }

    BrowserShortcutGuard.installed = true;

    document.addEventListener("keydown", (event) => {
      if (BrowserShortcutGuard.isBrowserShortcut(event)) {
        event.preventDefault();
      }
    }, { capture: true });
  }

  private static isBrowserShortcut(event: KeyboardEvent): boolean
  {
    const modified = (event.ctrlKey || event.metaKey) && !event.altKey;

    if (modified && BROWSER_SHORTCUT_KEYS_WITH_MODIFIER.includes(event.code)) {
      return true;
    }

    return BROWSER_SHORTCUT_KEYS_ALONE.includes(event.code);
  }
}
