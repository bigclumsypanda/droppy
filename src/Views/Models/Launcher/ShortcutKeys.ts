import { RuntimePlatform } from "@/Shared/Lib/Models/RuntimePlatform";

/**
 * In the system's words (`Ctrl+Alt+Space`): modifiers first, the key by its place on the keyboard so it means the same
 * on every layout.
 */
export class ShortcutKeys
{
  private static readonly MODIFIERS = ["Control", "Alt", "Shift", "Meta", "OS", "AltGraph"];

  private static readonly MAC_CAPS: Readonly<Record<string, string>> = { Ctrl: "⌃", Alt: "⌥", Shift: "⇧", Super: "⌘" };

  /** A single key too; null while only modifiers are held. */
  static fromPress(press: { readonly code: string; readonly key: string; readonly ctrlKey: boolean; readonly altKey: boolean; readonly shiftKey: boolean; readonly metaKey: boolean }): string | null
  {
    if (ShortcutKeys.MODIFIERS.includes(press.key) || press.code.length === 0) {
      return null;
    }

    const modifiers = [press.ctrlKey && "Ctrl", press.altKey && "Alt", press.shiftKey && "Shift", press.metaKey && "Super"].filter((name) => name !== false);

    return [...modifiers, press.code].join("+");
  }

  /** By its place (`CapsLock`, `KeyQ`); null for none. */
  static keyOf(press: { readonly code: string }): string | null
  {
    return press.code.length > 0 ? press.code : null;
  }

  /** `KeyK` is K, `Digit1` is 1; on a Mac the modifiers are ⌃ ⌥ ⇧ ⌘. */
  static caps(shortcut: string, mac: boolean = RuntimePlatform.isMac()): readonly string[]
  {
    return shortcut
      .split("+")
      .filter((part) => part.length > 0)
      .map((part) => (mac ? ShortcutKeys.MAC_CAPS[part] : undefined) ?? part.replace(/^Key(?=[A-Z]$)/u, "").replace(/^Digit(?=\d$)/u, ""));
  }
}
