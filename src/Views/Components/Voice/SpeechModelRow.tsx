import { Check, Download, Loader2, Trash2, Wrench } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { useTranslation } from "react-i18next";

import type { SpeechEngineSetupStep } from "@/Application/Speech/Interfaces/SpeechEngineSetupStep";
import type { SpeechInstallProgress } from "@/Application/Speech/Interfaces/SpeechInstallProgress";
import type { SpeechModelInfo } from "@/Application/Speech/Interfaces/SpeechModelInfo";
import { Badge } from "@/Views/Components/Ui/badge";
import { Button } from "@/Views/Components/Ui/button";
import { Progress } from "@/Views/Components/Ui/progress";
import { cn } from "@/Views/Lib/Cn/cn";
import { SpeechModelLabels } from "@/Views/Models/Voice/SpeechModelLabels";

/**
 * A speech model as the first-run setup and the Listening and Speaking pages show it: its name, its note, its size or
 * that it is installed, and its download. Inside a radio group it can be chosen; given `actions`, it installs, sets up
 * its engine and is removed in place.
 */
export function SpeechModelRow({ model, recommended = false, progress, setup, selectable = true, actions }: {
  readonly model: SpeechModelInfo;
  readonly recommended?: boolean;
  readonly progress: SpeechInstallProgress | undefined;
  readonly setup: SpeechEngineSetupStep | undefined;
  /** Inside a radio group; an uninstalled model cannot be chosen where `actions` install it. */
  readonly selectable?: boolean;
  readonly actions?: {
    readonly busy: boolean;
    readonly onInstall: () => void;
    readonly onSetUp: () => void;
    readonly onRemove: () => void;
  };
})
{
  const { t } = useTranslation(["onboarding", "voice"]);
  const id = `speech-model-${model.id}`;
  const told = SpeechModelLabels.note(model.title);
  const note = told !== null && recommended ? SpeechModelLabels.unrecommended(told) : told;
  const settable = model.engineMissing && model.engineSetup;
  const unusable = (model.engineMissing && !model.engineSetup) || (actions !== undefined && !model.installed);
  const name = SpeechModelLabels.name(model.title);

  const sized = (megabytes: number): string => {
    const { unit, size } = SpeechModelLabels.size(megabytes);

    return t(`onboarding:voice.${unit}`, { size });
  };

  return (
    <div
      className={cn(
        "flex min-w-0 items-start gap-3 rounded-md border border-transparent bg-muted/35 px-3 py-2.5 transition-colors has-data-[state=checked]:border-primary/55 has-data-[state=checked]:bg-primary/8 motion-reduce:transition-none",
        selectable && !unusable && "hover:bg-accent/60",
      )}
      data-testid={id}
    >
      {selectable && (
        <RadioGroupPrimitive.Item
          id={id}
          value={model.id}
          disabled={unusable}
          aria-label={name}
          className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border border-input outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-45 data-[state=checked]:border-primary"
        >
          <RadioGroupPrimitive.Indicator className="size-2 rounded-full bg-primary" />
        </RadioGroupPrimitive.Item>
      )}
      <label htmlFor={selectable ? id : undefined} className={cn("flex min-w-0 flex-1 flex-col gap-0.5", selectable && !unusable && "cursor-pointer")}>
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-medium break-words" title={model.title}>{name}</span>
          {recommended && <Badge variant="secondary">{t("onboarding:voice.recommended")}</Badge>}
        </span>
        {note !== null && <span className="text-xs text-muted-foreground first-letter:uppercase">{note}</span>}
        {model.engineMissing && <span className="text-xs text-muted-foreground">{t(model.engineSetup ? "voice:settings.engineSetup" : "voice:settings.engineMissing")}</span>}
        {progress !== undefined && (
          <span className="mt-1 flex items-center gap-2 text-xs text-muted-foreground duration-300 animate-in fade-in-0">
            <Progress value={SpeechModelLabels.installPercent(progress)} className="h-1 flex-1" aria-label={name} />
            <span className="tabular-nums">{progress.unpacking ? t("voice:settings.unpacking") : t("onboarding:voice.sizeMb", { size: Math.round(progress.received / 1_048_576) })}</span>
          </span>
        )}
        {setup !== undefined && (
          <span className="mt-1 flex items-center gap-2 text-xs text-muted-foreground duration-300 animate-in fade-in-0" role="status">
            <Progress value={setup.share * 100} className="h-1 flex-1" aria-label={t(`voice:settings.setupSteps.${setup.step}`)} />
            <span>{t(`voice:settings.setupSteps.${setup.step}`)}</span>
          </span>
        )}
      </label>
      <span className="flex shrink-0 items-center gap-1 pt-0.5 text-xs text-muted-foreground tabular-nums">
        {model.installed && <Check aria-hidden="true" className="size-3.5 text-primary" />}
        {model.installed ? t("onboarding:voice.installed") : sized(model.sizeMb)}
      </span>
      {actions !== undefined && <ModelActions model={model} settable={settable} busy={actions.busy || progress !== undefined} setting={setup !== undefined} actions={actions} name={name} />}
    </div>
  );
}

function ModelActions({ model, settable, busy, setting, actions, name }: {
  readonly model: SpeechModelInfo;
  readonly settable: boolean;
  readonly busy: boolean;
  readonly setting: boolean;
  readonly actions: { readonly busy: boolean; readonly onInstall: () => void; readonly onSetUp: () => void; readonly onRemove: () => void };
  readonly name: string;
})
{
  const { t } = useTranslation("voice");

  if (settable) {
    return (
      <Button type="button" variant="outline" size="sm" className="-my-0.5 shrink-0" disabled={actions.busy} onClick={actions.onSetUp}>
        {setting ? <Loader2 aria-hidden="true" className="size-3.5 animate-spin motion-reduce:animate-none" /> : <Wrench aria-hidden="true" className="size-3.5" />}
        {t("settings.setUpEngine")}
      </Button>
    );
  }

  if (model.installed) {
    return (
      <Button type="button" variant="ghost" size="icon" className="-my-1 size-7 shrink-0" aria-label={t("settings.remove", { name })} title={t("settings.remove", { name })} onClick={actions.onRemove}>
        <Trash2 aria-hidden="true" className="size-3.5" />
      </Button>
    );
  }

  return (
    <Button type="button" variant="outline" size="sm" className="-my-0.5 shrink-0" disabled={busy || model.engineMissing} onClick={actions.onInstall}>
      <Download aria-hidden="true" className="size-3.5" />
      {t("settings.install")}
    </Button>
  );
}
