import { describe, expect, it } from "vitest";

import { DEFAULT_LAUNCHER_PREFERENCE, NEW_PROMPT_TRIGGER } from "@/Application/Preferences/Config/LauncherPreferenceConfig";
import type { LauncherPreference } from "@/Application/Preferences/Interfaces/LauncherPreference";
import { LauncherConflicts } from "@/Views/Models/Launcher/LauncherConflicts";

const launcher: LauncherPreference = {
  ...DEFAULT_LAUNCHER_PREFERENCE,
  summon: "knock",
  knockKey: "ctrl",
  prompts: [{ ...NEW_PROMPT_TRIGGER, id: "a", prompt: "Look", screenshot: false, enabled: true }],
};

const clash = (owner: string, patch: Parameters<typeof LauncherConflicts.with>[2]): string | null => LauncherConflicts.clash(LauncherConflicts.with(launcher, owner, patch), owner);

describe("LauncherConflicts", () => {
  it("finds a knock another owner hears, either key of a pair included", () => {
    expect(clash("prompt:a", { summon: "knock", knockKey: "ctrl" })).toBe("launcher");
    expect(clash("prompt:a", { summon: "knock", knockKey: "ControlRight" })).toBe("launcher");
    expect(clash("prompt:a", { summon: "knock", knockKey: "ShiftRight" })).toBeNull();
  });

  it("finds a shortcut a built-in hotkey holds, in any order of its keys", () => {
    expect(clash("prompt:a", { summon: "shortcut", shortcut: "Alt+Ctrl+KeyS" })).toBe("hotkey:screenshot");
    expect(clash("hotkey:stop", { shortcut: "Ctrl+Alt+KeyC" })).toBe("hotkey:observer");
    expect(clash("hotkey:stop", { shortcut: "Ctrl+Alt+KeyQ" })).toBeNull();
  });
});
