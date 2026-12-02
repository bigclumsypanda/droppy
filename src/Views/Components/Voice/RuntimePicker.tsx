import type { TFunction } from "i18next";
import { Cpu, Download, Gpu, WandSparkles } from "lucide-react";
import { useTranslation } from "react-i18next";

import { DETECT_RUNTIME } from "@/Application/Preferences/Config/SpeechRuntimeConfig";
import type { SpeechModelInfo } from "@/Application/Speech/Interfaces/SpeechModelInfo";
import type { SpeechRuntimeInfo } from "@/Application/Speech/Interfaces/SpeechRuntimeInfo";
import { ChoiceGroup } from "@/Views/Components/App/ChoiceGroup";
import { Button } from "@/Views/Components/Ui/button";
import { SpeechModelLabels } from "@/Views/Models/Voice/SpeechModelLabels";
import { SpeechRuntimeLabels } from "@/Views/Models/Voice/SpeechRuntimeLabels";

/** A card the computer does not have is never listed; one whose engine is missing is shown, not chosen. */
export function RuntimePicker({ model, chosen, label, disabled = false, onChoose }: {
  readonly model: SpeechModelInfo;
  /** `auto` or a runtime id. */
  readonly chosen: string;
  readonly label: string;
  readonly disabled?: boolean;
  readonly onChoose: (runtime: string) => void;
})
{
  const { t } = useTranslation("voice");
  const value = SpeechRuntimeLabels.shown(model, chosen);
  const current = SpeechRuntimeLabels.current(model);
  const shown = SpeechRuntimeLabels.of(model, value);

  return (
    <div className="flex w-full min-w-0 flex-col gap-1.5">
      <ChoiceGroup
        label={label}
        layout="list"
        value={value}
        disabled={disabled || model.runtimes.length === 0}
        onChange={onChoose}
        options={[
          { value: DETECT_RUNTIME, icon: WandSparkles, label: t("settings.runtimeAuto"), ...(current === undefined ? {} : { detail: current.api ?? t("settings.runtimeCpuShort") }) },
          ...model.runtimes.map((runtime) => ({
            value: runtime.id,
            icon: runtime.backend === "cpu" ? Cpu : Gpu,
            label: runtime.device,
            detail: runtime.downloadMb > 0 ? t("settings.runtimeToDownload", { size: sizeText(runtime.downloadMb, t) }) : runtime.api ?? t("settings.runtimeCpuShort"),
            disabled: !runtime.ready,
          })),
        ]}
        testId="runtime"
      />
      {shown !== undefined && <RuntimeCost runtime={shown} />}
      {/* A place chosen before its files were downloaded (picked for another model) runs nowhere until they are. */}
      {shown !== undefined && shown.downloadMb > 0 && model.installed && value !== DETECT_RUNTIME && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit"
          disabled={disabled}
          onClick={() => onChoose(value)}
        >
          <Download aria-hidden="true" className="size-3.5" />
          {t("settings.runtimeDownloadNow")}
        </Button>
      )}
    </div>
  );
}

export function RuntimeCost({ runtime }: { readonly runtime: SpeechRuntimeInfo })
{
  const { t } = useTranslation(["voice", "onboarding"]);

  const sized = (megabytes: number): string => {
    const { unit, size } = SpeechModelLabels.size(megabytes);

    return t(`onboarding:voice.${unit}`, { size });
  };

  const parts = [t("voice:settings.runtimeMemory", { size: sized(runtime.memoryMb) })];

  if (runtime.videoMemoryMb > 0) {
    parts.push(t("voice:settings.runtimeVideoMemory", { size: sized(runtime.videoMemoryMb) }));
  }

  if (runtime.downloadMb > 0) {
    parts.push(t("voice:settings.runtimeDownload", { size: sized(runtime.downloadMb) }));
  }

  return (
    <span className="flex flex-col text-xs text-muted-foreground" data-testid="runtime-cost">
      <span className="tabular-nums">{parts.join(" · ")}</span>
      {!runtime.ready && <span>{t("voice:settings.runtimeNoEngine")}</span>}
      {runtime.ready && runtime.integrated && <span>{t("voice:settings.runtimeBuiltIn")}</span>}
    </span>
  );
}

function sizeText(megabytes: number, t: TFunction<"voice">): string
{
  const { unit, size } = SpeechModelLabels.size(megabytes);

  return t(`onboarding:voice.${unit}`, { size });
}
