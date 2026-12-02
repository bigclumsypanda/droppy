import { Cpu, Loader2, type LucideIcon, Mic, Volume2 } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import { DETECT_LANGUAGE } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import { DETECT_RUNTIME } from "@/Application/Preferences/Config/SpeechRuntimeConfig";
import type { SpeechModelInfo } from "@/Application/Speech/Interfaces/SpeechModelInfo";
import type { SpeechRuntimePart } from "@/Application/Speech/Types/SpeechRuntimePart";
import { ComputerSummary } from "@/Views/Components/Setup/ComputerSummary";
import { Button } from "@/Views/Components/Ui/button";
import { RadioGroup } from "@/Views/Components/Ui/radio-group";
import { ModelLoadLine } from "@/Views/Components/Voice/ModelLoadLine";
import { RuntimePicker } from "@/Views/Components/Voice/RuntimePicker";
import { SpeechModelRow } from "@/Views/Components/Voice/SpeechModelRow";
import { VoiceChoice } from "@/Views/Components/Voice/VoiceChoice";
import { VoiceOrb } from "@/Views/Components/Voice/VoiceOrb";
import { useSpeechModelLoad } from "@/Views/Hooks/Voice/useSpeechModelLoad";
import { useSpeechModels } from "@/Views/Hooks/Voice/useSpeechModels";
import { useSpeechRuntimes } from "@/Views/Hooks/Voice/useSpeechRuntimes";
import { useVoiceSample } from "@/Views/Hooks/Voice/useVoiceSample";
import type { VoiceSetupNeeds } from "@/Views/Models/Setup/Interfaces/VoiceSetupNeeds";
import { VoiceSetupPlan } from "@/Views/Models/Setup/VoiceSetupPlan";
import { SpeechModelLabels } from "@/Views/Models/Voice/SpeechModelLabels";
import type { SpeechModelLoads } from "@/Views/Models/Voice/SpeechModelLoads";
import type { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";

const HAPPY = () => "happy" as const;

type Working = "engine" | "download" | "load" | null;

/**
 * One instance serves both steps (`part`), so a choice made on one survives the other. Models already there are loaded
 * at once, so a second start downloads nothing again; voice input or output switched off is not loaded.
 */
export function VoiceSetupStep({ part, heading, speech, settings, loads, onReady }: {
  readonly part: "listening" | "speaking";
  /** The step's title and description, beside Droppy. */
  readonly heading: ReactNode;
  readonly speech: SpeechPort;
  readonly settings: SpeechSettingsStore;
  readonly loads: SpeechModelLoads;
  readonly onReady: (ready: { readonly listening: boolean; readonly speaking: boolean }) => void;
})
{
  const { t } = useTranslation("onboarding");
  const preference = useSyncExternalStore((listener) => settings.subscribe(listener), () => settings.current);
  const settingsLoaded = useSyncExternalStore((listener) => settings.subscribe(listener), () => settings.loaded);
  const catalogue = useSpeechModels(speech);
  const { models, loaded, progress, setups, install, setUpEngine, installRuntime } = catalogue;
  const runtimes = useSpeechRuntimes(speech, catalogue);
  const sample = useVoiceSample(speech);
  const recognizerLoad = useSpeechModelLoad(loads, "recognizer");
  const voiceLoad = useSpeechModelLoad(loads, "voice");
  const [choice, setChoice] = useState<{ readonly recognizerId: string; readonly voiceId: string } | null>(null);
  const [ready, setReady] = useState<{ readonly recognizerId: string | null; readonly voiceId: string | null }>({ recognizerId: null, voiceId: null });
  const [working, setWorking] = useState<Working>(null);
  const [failed, setFailed] = useState(false);
  // Not tried again by themselves, only when the user asks.
  const failedLoads = useRef(new Set<string>());

  // Once the catalogue and the user's own settings are known (choosing writes them).
  useEffect(() => {
    if (loaded && settingsLoaded && choice === null) {
      setChoice({ recognizerId: VoiceSetupPlan.firstRecognizer(models, preference.recognizerId), voiceId: VoiceSetupPlan.firstVoice(models, preference.voiceId) });
    }
  }, [choice, loaded, models, preference.recognizerId, preference.voiceId, settingsLoaded]);

  const picked = runtimes.choices ?? undefined;
  const hearingNeeds = choice === null ? null : VoiceSetupPlan.needs(models, { recognizerId: choice.recognizerId }, picked);
  const voiceNeeds = choice === null ? null : VoiceSetupPlan.needs(models, { voiceId: choice.voiceId }, picked);
  const hears = complete(hearingNeeds) && choice !== null && ready.recognizerId === choice.recognizerId;
  const speaks = complete(voiceNeeds) && choice !== null && ready.voiceId === choice.voiceId;
  const needs = part === "listening" ? hearingNeeds : voiceNeeds;
  const isReady = part === "listening" ? hears : speaks;
  const target = choice?.[part === "listening" ? "recognizerId" : "voiceId"] ?? null;

  useEffect(() => onReady({ listening: hears, speaking: speaks }), [hears, speaks, onReady]);

  /** Answers whether it loaded. */
  const bring = useCallback(async (which: "listening" | "speaking", id: string, known: readonly SpeechModelInfo[]): Promise<boolean> => {
    setWorking("load");
    setFailed(false);

    // A store that cannot write still holds the choice for this run, so loading goes on.
    await settings.update(which === "listening" ? { recognizerId: id } : { voiceId: id })
      .catch((error: unknown) => console.warn("[droppy] could not keep the chosen voice", error));

    let done: boolean;

    // Switched off by the user, installed is enough.
    if (which === "listening") {
      const recognizer = known.find((model) => model.id === id);
      const asked = settings.current.recognitionLanguage;
      const language = recognizer?.languageChoice === true && recognizer.languages.includes(asked) ? asked : DETECT_LANGUAGE;
      done = !settings.current.listeningOn || await speech.loadRecognizer(id, language).then(() => true, () => false);
    } else {
      done = !settings.current.speakingOn || await speech.prepareVoice(id).then(() => true, () => false);
    }

    const key = `${which}|${id}`;

    if (done) {
      failedLoads.current.delete(key);
      setReady((current) => (which === "listening" ? { ...current, recognizerId: id } : { ...current, voiceId: id }));
    } else {
      failedLoads.current.add(key);
    }

    setFailed(!done);
    setWorking(null);

    return done;
  }, [settings, speech]);

  useEffect(() => {
    if (!complete(needs) || isReady || working !== null || target === null || failedLoads.current.has(`${part}|${target}`)) {
      return;
    }

    void bring(part, target, models);
  }, [bring, isReady, models, needs, part, target, working]);

  const go = async (): Promise<void> => {
    if (target === null || needs === null || needs.blocked) {
      return;
    }

    const fail = (): void => {
      setWorking(null);
      setFailed(true);
    };

    for (const id of needs.engines) {
      setWorking("engine");

      if (!(await setUpEngine(id))) {
        return fail();
      }
    }

    setWorking("download");

    if (!(await install(needs.install))) {
      return fail();
    }

    for (const files of needs.runtimeFiles) {
      if (!(await installRuntime(files.id, files.runtime))) {
        return fail();
      }
    }

    const known = await speech.speechCatalog().catch(() => models);

    if (await bring(part, target, known) && part === "speaking") {
      void sample.play(target, settings.current.speed);
    }
  };

  const recognizers = VoiceSetupPlan.recognizers(models);
  const voiceModels = VoiceSetupPlan.voiceModels(models);
  const voiceModel = choice === null ? undefined : VoiceSetupPlan.voiceModelOf(models, choice.voiceId);
  const recognizerModel = choice === null ? undefined : models.find((model) => model.id === choice.recognizerId);
  const shownModel = part === "listening" ? recognizerModel : voiceModel;
  const busy = working !== null;

  /** A model already loaded elsewhere is loaded again there. */
  const chooseRuntime = async (runtimePart: SpeechRuntimePart, model: SpeechModelInfo, runtime: string): Promise<void> => {
    if (!(await runtimes.choose(runtimePart, model, runtime))) {
      return;
    }

    if (target !== null) {
      failedLoads.current.delete(`${part}|${target}`);
    }

    setReady((current) => (runtimePart === "recognizer" ? { ...current, recognizerId: null } : { ...current, voiceId: null }));
  };

  const chooseVoice = (voiceId: string): void => {
    if (choice === null) {
      return;
    }

    setChoice({ ...choice, voiceId });

    // An installed voice says its sample at once: hearing it is how a voice is chosen.
    if (VoiceSetupPlan.voiceModelOf(models, voiceId)?.installed === true && !busy) {
      void settings.update({ voiceId }).catch((error: unknown) => console.warn("[droppy] could not keep the chosen voice", error));
      void sample.play(voiceId, settings.current.speed);
    }
  };

  const replay = part === "speaking" && isReady && choice !== null ? { onClick: () => void sample.play(choice.voiceId, settings.current.speed) } : {};
  const status = statusKey(part, { blocked: needs?.blocked === true, working, failed, isReady });
  const download = needs !== null && needs.megabytes > 0 ? SpeechModelLabels.size(needs.megabytes) : null;
  const load = part === "listening" ? recognizerLoad : voiceLoad;

  return (
    <div className="flex flex-col gap-4" data-testid="setup-voice">
      <section className="flex flex-col items-center gap-5 rounded-xl border bg-card px-5 py-4 shadow-xs sm:flex-row" data-testid="setup-droppy">
        <VoiceOrb
          size={96}
          phase={busy ? "thinking" : sample.phase}
          level={sample.level}
          mood={HAPPY}
          look={preference.look}
          label={part === "speaking" && isReady ? t("voice:settings.sayIt") : preference.name}
          {...replay}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          {heading}
          <p className="text-sm text-foreground/90" aria-live="polite" data-testid="setup-voice-status">{t(`voice.status.${status}`)}</p>
          {load !== null && <ModelLoadLine shown={load.shown} share={load.share} />}
        </div>
        {!isReady && (
          <Button
            type="button"
            className="shrink-0"
            disabled={busy || needs === null || needs.blocked}
            onClick={() => void go()}
            data-testid="setup-voice-install"
          >
            {busy && <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />}
            {download === null ? t("voice.load") : t("voice.install", { size: t(`voice.${download.unit}`, { size: download.size }) })}
          </Button>
        )}
      </section>
      {/* Both cards stretch to the taller one's height. */}
      <div className="grid gap-4 md:grid-cols-2">
        {part === "listening" && (
          <ChoiceCard icon={Mic} title={t("voice.listening")} hint={t("voice.listeningHint")}>
            <RadioGroup
              value={choice?.recognizerId ?? ""}
              onValueChange={(recognizerId) => choice !== null && setChoice({ ...choice, recognizerId })}
              disabled={busy}
              aria-label={t("voice.listening")}
              className="gap-1"
            >
              {recognizers.cpu.map((model) => (
                <SpeechModelRow key={model.id} model={model} recommended={VoiceSetupPlan.isRecommended(model)} progress={progress.get(model.id)} setup={setups.get(model.id)} />
              ))}
              {recognizers.gpu.length > 0 && <span className="pt-1 text-xs font-medium text-muted-foreground">{t("voice.gpu")}</span>}
              {recognizers.gpu.map((model) => <SpeechModelRow key={model.id} model={model} progress={progress.get(model.id)} setup={setups.get(model.id)} />)}
            </RadioGroup>
          </ChoiceCard>
        )}
        {part === "speaking" && (
          <ChoiceCard icon={Volume2} title={t("voice.speaking")} hint={t("voice.speakingHint")}>
            <RadioGroup
              value={voiceModel?.id ?? ""}
              onValueChange={(modelId) => {
                const chosen = models.find((model) => model.id === modelId);
                const first = chosen === undefined ? undefined : VoiceSetupPlan.voiceOf(chosen);

                if (first !== undefined) {
                  chooseVoice(first);
                }
              }}
              disabled={busy}
              aria-label={t("voice.speaking")}
              className="gap-1"
            >
              {voiceModels.map((model) => (
                <SpeechModelRow key={model.id} model={model} recommended={VoiceSetupPlan.isRecommended(model)} progress={progress.get(model.id)} setup={setups.get(model.id)} />
              ))}
            </RadioGroup>
            {voiceModel !== undefined && voiceModel.voices.length > 1 && (
              <CardPart label={t("voice.voices")}>
                <VoiceChoice models={[voiceModel]} value={choice?.voiceId ?? ""} disabled={busy} onChange={chooseVoice} />
              </CardPart>
            )}
          </ChoiceCard>
        )}
        <ChoiceCard icon={Cpu} title={t("voice.runsOn")} hint={t("voice.runsOnHint")}>
          {runtimes.choices !== null && <ComputerSummary hardware={runtimes.choices.hardware} />}
          {shownModel !== undefined && shownModel.runtimes.length > 0 && (
            <CardPart>
              <RuntimePicker
                model={shownModel}
                chosen={(part === "listening" ? runtimes.choices?.recognizer : runtimes.choices?.voice) ?? DETECT_RUNTIME}
                label={t("voice.runsOn")}
                disabled={busy}
                onChoose={(runtime) => void chooseRuntime(part === "listening" ? "recognizer" : "voice", shownModel, runtime)}
              />
            </CardPart>
          )}
          <p className="mt-auto border-t pt-3 text-xs text-pretty text-muted-foreground">{t("voice:settings.runsOnHint")}</p>
        </ChoiceCard>
      </div>
    </div>
  );
}

function complete(needs: VoiceSetupNeeds | null): boolean
{
  return needs !== null && !needs.blocked && needs.install.length === 0 && needs.runtimeFiles.length === 0 && needs.engines.length === 0;
}

function ChoiceCard({ icon: Icon, title, hint, children }: { readonly icon: LucideIcon; readonly title: string; readonly hint: string; readonly children: ReactNode })
{
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-4 shadow-xs">
      <header className="flex items-center gap-3">
        <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-foreground/80">
          <Icon className="size-4" />
        </span>
        <span className="flex min-w-0 flex-col">
          <h2 className="text-base font-semibold tracking-tight">{title}</h2>
          <span className="text-xs text-muted-foreground">{hint}</span>
        </span>
      </header>
      {children}
    </section>
  );
}

function CardPart({ label, children }: { readonly label?: string; readonly children: ReactNode })
{
  return (
    <div className="flex flex-col gap-2 border-t pt-3">
      {label !== undefined && <span className="text-xs font-medium text-muted-foreground">{label}</span>}
      {children}
    </div>
  );
}

function statusKey(
  part: "listening" | "speaking",
  { blocked, working, failed, isReady }: { readonly blocked: boolean; readonly working: Working; readonly failed: boolean; readonly isReady: boolean },
): string
{
  if (working === "load") {
    return `${part}.load`;
  }

  if (working !== null) {
    return working;
  }

  if (isReady) {
    return `${part}.ready`;
  }

  if (blocked) {
    return "blocked";
  }

  return failed ? "failed" : `${part}.choose`;
}
