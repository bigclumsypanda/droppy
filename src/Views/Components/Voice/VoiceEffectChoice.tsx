import { useTranslation } from "react-i18next";

import { VOICE_EFFECT_STRENGTH, VOICE_EFFECTS } from "@/Application/Preferences/Config/VoiceEffectConfig";
import type { VoiceEffect } from "@/Application/Preferences/Types/VoiceEffect";
import { ChoiceGroup } from "@/Views/Components/App/ChoiceGroup";
import { Slider } from "@/Views/Components/Ui/slider";
import { VOICE_EFFECT_SIGNS } from "@/Views/Models/Voice/Config/VoiceEffectSigns";

/** The effect and, once there is one, how strong. */
export function VoiceEffectChoice({ effect, strength, onChange }: {
  readonly effect: VoiceEffect;
  /** `VOICE_EFFECT_STRENGTH`. */
  readonly strength: number;
  readonly onChange: (change: { readonly effect?: VoiceEffect; readonly effectStrength?: number }) => void;
})
{
  const { t } = useTranslation("voice");
  const percent = Math.round(strength * 100);

  return (
    <div className="flex w-full min-w-0 flex-col gap-2.5">
      <ChoiceGroup
        label={t("effects.title")}
        value={effect}
        onChange={(next) => onChange({ effect: next })}
        options={VOICE_EFFECTS.map((id) => ({ value: id, icon: VOICE_EFFECT_SIGNS[id], label: t(`effects.names.${id}`) }))}
        testId="voice-effect"
      />
      {effect !== "none" && (
        <div className="flex h-8 items-center gap-3 text-sm">
          <span className="w-20 shrink-0">{t("effects.strength")}</span>
          <Slider
            className="min-w-0 flex-1"
            min={VOICE_EFFECT_STRENGTH.min}
            max={VOICE_EFFECT_STRENGTH.max}
            step={VOICE_EFFECT_STRENGTH.step}
            value={[strength]}
            aria-label={t("effects.strength")}
            aria-valuetext={`${percent}%`}
            onValueChange={([next]) => next !== undefined && onChange({ effectStrength: next })}
          />
          <span className="w-10 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{`${percent}%`}</span>
        </div>
      )}
    </div>
  );
}
