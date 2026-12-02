import type { ObserverPreference } from "@/Application/Preferences/Interfaces/ObserverPreference";

import { SettingWords } from "./SettingWords";
import type { SettingLine } from "./Types/SettingLine";

/** The Summon page's observer tuning, in its own words. Typed over every field, so a new one needs its line. */
export class ObserverSettingRows
{
  private static readonly FIELDS = {
    pictureSide: true,
    storyboardSide: true,
    frames: true,
    framesPerSecond: true,
    sensitivity: true,
    quietSeconds: true,
    soundSeconds: true,
    picturesKept: true,
    recordPerSecond: true,
    recordFrames: true,
    recordSide: true,
  } as const satisfies Readonly<Record<keyof ObserverPreference, true>>;

  static lines(observer: ObserverPreference): readonly SettingLine[]
  {
    return (Object.keys(ObserverSettingRows.FIELDS) as (keyof ObserverPreference)[]).map((field) =>
      SettingWords.line("summon", SettingWords.t(`voice:summon.tuning.${field}.label`), SettingWords.t(`voice:summon.tuning.${field}.value`, { value: observer[field] }))
    );
  }
}
