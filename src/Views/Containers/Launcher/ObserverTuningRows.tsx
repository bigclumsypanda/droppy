import { useTranslation } from "react-i18next";

import { OBSERVER_PREFERENCE_RANGES } from "@/Application/Preferences/Config/ObserverPreferenceConfig";
import type { ObserverPreference } from "@/Application/Preferences/Interfaces/ObserverPreference";
import { SettingRow } from "@/Views/Components/App/SettingRow";
import { Slider } from "@/Views/Components/Ui/slider";

const ROWS: readonly (keyof ObserverPreference)[] = [
  "pictureSide",
  "storyboardSide",
  "frames",
  "framesPerSecond",
  "recordPerSecond",
  "recordFrames",
  "recordSide",
  "sensitivity",
  "quietSeconds",
  "soundSeconds",
  "picturesKept",
];

/** Read at each look and each batch of sound (`ObserverTuning`), so a change applies in the chat under way too. */
export function ObserverTuningRows({ observer, onChange }: {
  readonly observer: ObserverPreference;
  readonly onChange: (patch: Partial<ObserverPreference>) => void;
})
{
  const { t } = useTranslation("voice");

  return ROWS.map((key) => {
    const range = OBSERVER_PREFERENCE_RANGES[key];
    const value = observer[key];
    const label = t(`summon.tuning.${key}.label`);

    return (
      <SettingRow key={key} label={label} description={t(`summon.tuning.${key}.description`, { value })} testId={`summon-tuning-${key}`}>
        <span className="w-16 text-right text-sm tabular-nums text-muted-foreground" aria-hidden="true">{t(`summon.tuning.${key}.value`, { value })}</span>
        <Slider
          aria-label={label}
          aria-valuetext={t(`summon.tuning.${key}.value`, { value })}
          className="w-56 py-1.5"
          min={range.min}
          max={range.max}
          step={range.step}
          value={[value]}
          onValueChange={([next]) => {
            if (next !== undefined) {
              onChange({ [key]: next });
            }
          }}
        />
      </SettingRow>
    );
  });
}
