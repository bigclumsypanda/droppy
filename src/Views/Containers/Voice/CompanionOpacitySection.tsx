import { Blend } from "lucide-react";
import { useTranslation } from "react-i18next";

import { OPACITY_RANGE } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import { PageSection } from "@/Views/Components/App/PageSection";
import { Slider } from "@/Views/Components/Ui/slider";

export function CompanionOpacitySection({ companion, bubble, caption, onChange }: {
  readonly companion: number;
  readonly bubble: number;
  readonly caption: number;
  readonly onChange: (patch: { readonly opacity?: number; readonly bubbleOpacity?: number; readonly captionOpacity?: number }) => void;
})
{
  const { t } = useTranslation("voice");

  const row = (label: string, value: number, change: (value: number) => void) => (
    <div className="grid grid-cols-[7rem_minmax(0,1fr)_3rem] items-center gap-4">
      <span className="text-sm">{label}</span>
      <Slider
        min={OPACITY_RANGE.min * 100}
        max={OPACITY_RANGE.max * 100}
        step={OPACITY_RANGE.step * 100}
        value={[Math.round(value * 100)]}
        onValueChange={([percent]) => percent !== undefined && change(percent / 100)}
        aria-label={label}
      />
      <span className="text-right text-xs tabular-nums text-muted-foreground">{Math.round(value * 100)}%</span>
    </div>
  );

  return (
    <PageSection icon={Blend} title={t("persona.opacityTitle")} description={t("persona.opacityDescription")}>
      <div className="flex flex-col gap-3">
        {row(t("persona.opacityDroppy"), companion, (opacity) => onChange({ opacity }))}
        {row(t("persona.opacityBubble"), bubble, (bubbleOpacity) => onChange({ bubbleOpacity }))}
        {row(t("persona.opacityCaption"), caption, (captionOpacity) => onChange({ captionOpacity }))}
      </div>
    </PageSection>
  );
}
