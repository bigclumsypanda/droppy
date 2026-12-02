import type { ObserverTuning } from "@/Application/Agents/Interfaces/ObserverTuning";

import { DEFAULT_OBSERVER_PREFERENCE, OBSERVER_PREFERENCE_RANGES } from "../Config/ObserverPreferenceConfig";
import type { ObserverPreference } from "../Interfaces/ObserverPreference";

/** Each setting within its range, else its default. */
export class ObserverPreferenceReader
{
  static read(value: unknown): ObserverPreference
  {
    const record = typeof value === "object" && value !== null ? value as Readonly<Record<string, unknown>> : {};
    const keys = Object.keys(DEFAULT_OBSERVER_PREFERENCE) as (keyof ObserverPreference)[];

    return Object.fromEntries(keys.map((key) => [key, ObserverPreferenceReader.within(record[key], key)])) as unknown as ObserverPreference;
  }

  /** Sizes in pixels, times in milliseconds, the change as a share. */
  static tuning(preference: ObserverPreference): ObserverTuning
  {
    return {
      pictureSide: preference.pictureSide,
      storyboardSide: preference.storyboardSide,
      frames: preference.frames,
      framesPerSecond: preference.framesPerSecond,
      changedShare: preference.sensitivity / 100,
      quietMs: preference.quietSeconds * 1000,
      soundEveryMs: preference.soundSeconds * 1000,
      recordEveryMs: 1000 / preference.recordPerSecond,
      recordFrames: preference.recordFrames,
      recordSide: preference.recordSide,
    };
  }

  private static within(value: unknown, key: keyof ObserverPreference): number
  {
    const range = OBSERVER_PREFERENCE_RANGES[key];

    return typeof value === "number" && Number.isFinite(value) && value >= range.min && value <= range.max ? value : range.default;
  }
}
