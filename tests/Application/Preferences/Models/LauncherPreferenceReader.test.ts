import { describe, expect, it } from "vitest";

import { DEFAULT_LAUNCHER_PREFERENCE } from "@/Application/Preferences/Config/LauncherPreferenceConfig";
import { DEFAULT_SPEECH_PREFERENCE } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import { LauncherPreferenceReader } from "@/Application/Preferences/Models/LauncherPreferenceReader";
import { SpeechPreferenceReader } from "@/Application/Preferences/Models/SpeechPreferenceReader";

describe("LauncherPreferenceReader", () => {
  it("keeps a setting it understands", () => {
    const stored = {
      summon: "shortcut",
      knockKey: "CapsLock",
      knockTimes: 5,
      shortcut: "Ctrl+Shift+KeyD",
      listen: false,
      observerShortcut: "",
      recordShortcut: "",
      screenshotShortcut: "",
      stopShortcut: "Ctrl+Alt+KeyX",
      listenShortcut: "",
      prompts: [{ id: "p1", prompt: "Explain this", screenshot: true, enabled: false, summon: "knock", knockKey: "ShiftRight", knockTimes: 2, shortcut: "" }],
    };

    expect(LauncherPreferenceReader.read(stored)).toEqual(stored);
  });

  it("drops a prompt shortcut without an id and keeps a new one's empty keys", () => {
    const read = LauncherPreferenceReader.read({ prompts: [{ prompt: "no id" }, { id: "p2", summon: "shortcut", shortcut: "" }, "junk"] }).prompts;

    expect(read).toEqual([{ id: "p2", prompt: "", screenshot: false, enabled: true, summon: "shortcut", knockKey: "shift", knockTimes: 3, shortcut: "" }]);
  });

  it("reads what is missing or not understood as its default", () => {
    expect(LauncherPreferenceReader.read(undefined)).toEqual(DEFAULT_LAUNCHER_PREFERENCE);
    expect(LauncherPreferenceReader.read({ summon: "whistle", knockKey: "<script>", knockTimes: 1, shortcut: " ", listen: "yes" })).toEqual(DEFAULT_LAUNCHER_PREFERENCE);
    expect(LauncherPreferenceReader.read({ knockTimes: 11 }).knockTimes).toBe(DEFAULT_LAUNCHER_PREFERENCE.knockTimes);
    expect(LauncherPreferenceReader.read({ knockTimes: 1 }).knockTimes).toBe(DEFAULT_LAUNCHER_PREFERENCE.knockTimes);
    // A double tap is a knock.
    expect(LauncherPreferenceReader.read({ knockTimes: 2 }).knockTimes).toBe(2);
    expect(LauncherPreferenceReader.read({ knockTimes: 8, knockKey: "KeyQ" })).toMatchObject({ knockTimes: 8, knockKey: "KeyQ", observerShortcut: "Ctrl+Alt+KeyC" });
  });

  it("reaches the speech settings, with the observer pace within its bounds", () => {
    const read = (patch: Record<string, unknown>) => SpeechPreferenceReader.read({ ...DEFAULT_SPEECH_PREFERENCE, ...patch });

    expect(read({ launcher: undefined })?.launcher).toEqual(DEFAULT_LAUNCHER_PREFERENCE);
    expect(read({ observerSeconds: 30 })?.observerSeconds).toBe(30);
    expect(read({ observerSeconds: 2 })?.observerSeconds).toBe(2);
    expect(read({ observerSeconds: 0 })?.observerSeconds).toBe(10);
  });

  it("keeps what was stored under the names observer mode had before (commentary)", () => {
    const { observerSeconds: _seconds, ...older } = DEFAULT_SPEECH_PREFERENCE;

    expect(SpeechPreferenceReader.read({ ...older, commentarySeconds: 25 })?.observerSeconds).toBe(25);
    expect(LauncherPreferenceReader.read({ commentaryShortcut: "Ctrl+Shift+KeyO" }).observerShortcut).toBe("Ctrl+Shift+KeyO");
  });
});
