import { useTranslation } from "react-i18next";

import type { SpeechModelInfo } from "@/Application/Speech/Interfaces/SpeechModelInfo";
import { ChoiceGroup } from "@/Views/Components/App/ChoiceGroup";
import { cn } from "@/Views/Lib/Cn/cn";
import { SpeechModelLabels } from "@/Views/Models/Voice/SpeechModelLabels";

/** Every voice of the models given, under its model's name; choosing one in one model leaves the others unchosen. */
export function VoiceChoice({ models, value, onChange, disabled = false, compact = false }: {
  readonly models: readonly SpeechModelInfo[];
  readonly value: string;
  readonly onChange: (voiceId: string) => void;
  readonly disabled?: boolean;
  readonly compact?: boolean;
})
{
  const { t } = useTranslation("voice");
  const named = models.length > 1;

  return (
    <div className={cn("flex w-full min-w-0 flex-col", compact ? "gap-2" : "gap-3")} data-testid="voice-choice">
      {models.map((model) => {
        const modelName = SpeechModelLabels.name(model.title);

        return (
          <div key={model.id} className="flex min-w-0 flex-col gap-1.5">
            {named && <span className="text-xs font-medium text-muted-foreground">{modelName}</span>}
            <ChoiceGroup
              label={named ? `${t("settings.voice")}: ${modelName}` : t("settings.voice")}
              size={compact ? "compact" : "default"}
              disabled={disabled}
              value={model.voices.some((voice) => voice.id === value) ? value : ""}
              onChange={onChange}
              options={model.voices.map((voice) => ({
                value: voice.id,
                icon: voice.name.charAt(0),
                label: voice.name,
                title: `${voice.name} · ${t(`settings.genders.${voice.gender}`)} · ${modelName}`,
              }))}
              testId={`voices-${model.id}`}
            />
          </div>
        );
      })}
    </div>
  );
}
