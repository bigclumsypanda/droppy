import { describe, expect, it } from "vitest";

import { ShortcutKeys } from "@/Views/Models/Launcher/ShortcutKeys";

describe("ShortcutKeys", () => {
  it("names the key caps by their place, with the modifiers as stored", () => {
    expect(ShortcutKeys.caps("Ctrl+Alt+KeyK", false)).toEqual(["Ctrl", "Alt", "K"]);
    expect(ShortcutKeys.caps("Shift+Digit1", false)).toEqual(["Shift", "1"]);
  });

  it("shows a Mac's modifiers as its key caps wear them", () => {
    expect(ShortcutKeys.caps("Ctrl+Alt+Shift+Super+Space", true)).toEqual(["⌃", "⌥", "⇧", "⌘", "Space"]);
  });
});
