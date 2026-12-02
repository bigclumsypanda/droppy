import type { Hotkey } from "@/Application/Ports/Types/Hotkey";
import type { KnockKey } from "@/Application/Ports/Types/KnockKey";

import type { LauncherPreference } from "../Interfaces/LauncherPreference";
import type { LauncherTrigger } from "../Interfaces/LauncherTrigger";
import type { LauncherSummonMode } from "../Types/LauncherSummonMode";

export const LAUNCHER_SUMMON_MODES: readonly LauncherSummonMode[] = ["knock", "shortcut", "off"];

/** Offered at once; any other key can be picked by pressing it. */
export const KNOCK_KEYS: readonly KnockKey[] = ["ctrl", "shift", "alt", "ControlRight", "ShiftRight", "AltRight", "CapsLock"];

/** Fewer than `min` are ordinary double presses. */
export const KNOCK_TIMES = { min: 2, max: 10 } as const;

export const DEFAULT_LAUNCHER_PREFERENCE: LauncherPreference = {
  summon: "knock",
  knockKey: "ctrl",
  knockTimes: 3,
  shortcut: "Ctrl+Alt+Space",
  listen: true,
  observerShortcut: "Ctrl+Alt+KeyC",
  recordShortcut: "Ctrl+Alt+KeyR",
  screenshotShortcut: "Ctrl+Alt+KeyS",
  stopShortcut: "",
  listenShortcut: "",
  prompts: [],
};

/** A new prompt shortcut works once its keys are recorded. */
export const NEW_PROMPT_TRIGGER: LauncherTrigger = { summon: "shortcut", knockKey: "shift", knockTimes: 3, shortcut: "" };

export const PROMPT_SHORTCUT_LIMITS = { count: 50, promptChars: 4000, idChars: 64 } as const;

/** The Summon page lists them in this order. */
export const HOTKEY_PREFERENCES: readonly { readonly hotkey: Hotkey; readonly setting: "observerShortcut" | "recordShortcut" | "screenshotShortcut" | "stopShortcut" | "listenShortcut" }[] = [
  { hotkey: "observer", setting: "observerShortcut" },
  { hotkey: "record", setting: "recordShortcut" },
  { hotkey: "screenshot", setting: "screenshotShortcut" },
  { hotkey: "stop", setting: "stopShortcut" },
  { hotkey: "listen", setting: "listenShortcut" },
];

/** Seconds. */
export const OBSERVER_SECONDS = { min: 2, max: 120, step: 1, default: 10 } as const;
