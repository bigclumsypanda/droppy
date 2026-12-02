import { DEFAULT_LAUNCHER_PREFERENCE, KNOCK_TIMES, LAUNCHER_SUMMON_MODES, NEW_PROMPT_TRIGGER, PROMPT_SHORTCUT_LIMITS } from "../Config/LauncherPreferenceConfig";
import type { LauncherPreference } from "../Interfaces/LauncherPreference";
import type { LauncherTrigger } from "../Interfaces/LauncherTrigger";
import type { PromptShortcut } from "../Interfaces/PromptShortcut";

/** Whatever is missing or not understood reads as its default. */
export class LauncherPreferenceReader
{
  /** `ctrl`, or a web key name such as `CapsLock` or `KeyQ`. */
  private static readonly KEY_NAME = /^[A-Za-z][A-Za-z0-9]{0,31}$/u;

  static read(value: unknown): LauncherPreference
  {
    const record = LauncherPreferenceReader.fields(value);

    if (record === null) {
      return DEFAULT_LAUNCHER_PREFERENCE;
    }

    // Stored as `commentaryShortcut` before observer mode had its name.
    const observerShortcut = record["observerShortcut"] ?? record["commentaryShortcut"];

    return {
      ...LauncherPreferenceReader.trigger(record, DEFAULT_LAUNCHER_PREFERENCE),
      listen: typeof record["listen"] === "boolean" ? record["listen"] : DEFAULT_LAUNCHER_PREFERENCE.listen,
      // Empty is a choice (no shortcut); missing reads as the default.
      observerShortcut: LauncherPreferenceReader.hotkey(observerShortcut, DEFAULT_LAUNCHER_PREFERENCE.observerShortcut),
      recordShortcut: LauncherPreferenceReader.hotkey(record["recordShortcut"], DEFAULT_LAUNCHER_PREFERENCE.recordShortcut),
      screenshotShortcut: LauncherPreferenceReader.hotkey(record["screenshotShortcut"], DEFAULT_LAUNCHER_PREFERENCE.screenshotShortcut),
      stopShortcut: LauncherPreferenceReader.hotkey(record["stopShortcut"], DEFAULT_LAUNCHER_PREFERENCE.stopShortcut),
      listenShortcut: LauncherPreferenceReader.hotkey(record["listenShortcut"], DEFAULT_LAUNCHER_PREFERENCE.listenShortcut),
      prompts: LauncherPreferenceReader.prompts(record["prompts"]),
    };
  }

  private static prompts(value: unknown): readonly PromptShortcut[]
  {
    if (!Array.isArray(value)) {
      return [];
    }

    return value.slice(0, PROMPT_SHORTCUT_LIMITS.count).flatMap((item: unknown) => {
      const record = LauncherPreferenceReader.fields(item);
      const id = record?.["id"];

      if (record === null || typeof id !== "string" || id.length === 0 || id.length > PROMPT_SHORTCUT_LIMITS.idChars) {
        return [];
      }

      return [{
        ...LauncherPreferenceReader.trigger(record, NEW_PROMPT_TRIGGER),
        id,
        prompt: typeof record["prompt"] === "string" ? record["prompt"].slice(0, PROMPT_SHORTCUT_LIMITS.promptChars) : "",
        screenshot: record["screenshot"] === true,
        enabled: record["enabled"] !== false,
      }];
    });
  }

  private static trigger(record: Readonly<Record<string, unknown>>, fallback: LauncherTrigger): LauncherTrigger
  {
    const times = record["knockTimes"];
    const shortcut = record["shortcut"];
    const knockKey = record["knockKey"];
    const timesFit = typeof times === "number" && Number.isInteger(times) && times >= KNOCK_TIMES.min && times <= KNOCK_TIMES.max;

    return {
      summon: LAUNCHER_SUMMON_MODES.find((mode) => mode === record["summon"]) ?? fallback.summon,
      knockKey: typeof knockKey === "string" && LauncherPreferenceReader.KEY_NAME.test(knockKey) ? knockKey : fallback.knockKey,
      knockTimes: timesFit ? times : fallback.knockTimes,
      shortcut: typeof shortcut === "string" && shortcut.trim().length > 0 ? shortcut.trim().slice(0, 80) : fallback.shortcut,
    };
  }

  private static fields(value: unknown): Readonly<Record<string, unknown>> | null
  {
    return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Readonly<Record<string, unknown>> : null;
  }

  private static hotkey(value: unknown, fallback: string): string
  {
    return typeof value === "string" ? value.trim().slice(0, 80) : fallback;
  }
}
