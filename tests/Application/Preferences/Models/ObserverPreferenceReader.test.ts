import { describe, expect, it } from "vitest";

import { OBSERVER_TUNING_DEFAULT } from "@/Application/Agents/Config/ObserverConfig";
import { DEFAULT_OBSERVER_PREFERENCE } from "@/Application/Preferences/Config/ObserverPreferenceConfig";
import { LauncherPreferenceReader } from "@/Application/Preferences/Models/LauncherPreferenceReader";
import { ObserverPreferenceReader } from "@/Application/Preferences/Models/ObserverPreferenceReader";

describe("ObserverPreferenceReader", () => {
  it("reads settings from before they existed as the way observer mode always worked", () => {
    expect(ObserverPreferenceReader.read(undefined)).toEqual(DEFAULT_OBSERVER_PREFERENCE);
    expect(ObserverPreferenceReader.tuning(DEFAULT_OBSERVER_PREFERENCE)).toEqual(OBSERVER_TUNING_DEFAULT);
  });

  it("keeps each setting within its range, else its default", () => {
    const read = ObserverPreferenceReader.read({ pictureSide: 1536, frames: 99, sensitivity: "high", soundSeconds: 7 });

    expect(read).toMatchObject({ pictureSide: 1536, frames: DEFAULT_OBSERVER_PREFERENCE.frames, sensitivity: DEFAULT_OBSERVER_PREFERENCE.sensitivity, soundSeconds: 7 });
  });

  it("gives the agent sizes in pixels, times in milliseconds and the change as a share", () => {
    const tuning = ObserverPreferenceReader.tuning({ ...DEFAULT_OBSERVER_PREFERENCE, sensitivity: 8, quietSeconds: 30, soundSeconds: 12, storyboardSide: 1792 });

    expect(tuning).toMatchObject({ changedShare: 0.08, quietMs: 30_000, soundEveryMs: 12_000, storyboardSide: 1792 });
  });
});

describe("LauncherPreferenceReader shortcuts from any program", () => {
  it("reads a missing one as its default and an empty one as none", () => {
    expect(LauncherPreferenceReader.read({ summon: "knock" })).toMatchObject({ screenshotShortcut: "Ctrl+Alt+KeyS", stopShortcut: "", listenShortcut: "" });
    expect(LauncherPreferenceReader.read({ summon: "knock", screenshotShortcut: "", stopShortcut: " Ctrl+Alt+KeyX " })).toMatchObject({ screenshotShortcut: "", stopShortcut: "Ctrl+Alt+KeyX" });
  });
});
