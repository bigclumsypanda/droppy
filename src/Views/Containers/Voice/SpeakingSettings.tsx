import { AudioLines, Loader2, Play, Speaker, Volume2 } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import { SPEECH_SPEED } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import { DETECT_RUNTIME } from "@/Application/Preferences/Config/SpeechRuntimeConfig";
import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";
import { PageSection } from "@/Views/Components/App/PageSection";
import { Button } from "@/Views/Components/Ui/button";
import { Slider } from "@/Views/Components/Ui/slider";
import { AudioDeviceChoice } from "@/Views/Components/Voice/AudioDeviceChoice";
import { ModelLoadLine } from "@/Views/Components/Voice/ModelLoadLine";
import { RuntimePicker } from "@/Views/Components/Voice/RuntimePicker";
import { SettingField } from "@/Views/Components/Voice/SettingField";
import { SettingLine } from "@/Views/Components/Voice/SettingLine";
import { SpeechModelRow } from "@/Views/Components/Voice/SpeechModelRow";
import { VoiceChoice } from "@/Views/Components/Voice/VoiceChoice";
import { VoiceEffectChoice } from "@/Views/Components/Voice/VoiceEffectChoice";
import { useAudioDevices } from "@/Views/Hooks/Voice/useAudioDevices";
import { useRuntimeMove } from "@/Views/Hooks/Voice/useRuntimeMove";
import { useSpeechModelLoad } from "@/Views/Hooks/Voice/useSpeechModelLoad";
import type { useSpeechModels } from "@/Views/Hooks/Voice/useSpeechModels";
import type { useSpeechRuntimes } from "@/Views/Hooks/Voice/useSpeechRuntimes";
import { useVoiceSample } from "@/Views/Hooks/Voice/useVoiceSample";
import type { CompanionStatusStore } from "@/Views/Models/Voice/CompanionStatusStore";
import type { SpeechModelLoads } from "@/Views/Models/Voice/SpeechModelLoads";
import type { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";

import { SpeakingDroppy } from "./SpeakingDroppy";

/** A voice, an effect or a pace chosen here is heard at once: Droppy says the sample with it. */
export function SpeakingSettings({ speech, settings, loads, catalogue, runtimes, status, look }: {
  readonly speech: SpeechPort;
  readonly settings: SpeechSettingsStore;
  readonly loads: SpeechModelLoads;
  readonly catalogue: ReturnType<typeof useSpeechModels>;
  readonly runtimes: ReturnType<typeof useSpeechRuntimes>;
  readonly status?: CompanionStatusStore;
  /** The open chat's companion (its preset's look); without it, the default's. */
  readonly look?: CompanionLook;
})
{
  const { t } = useTranslation("voice");
  const preference = useSyncExternalStore((listener) => settings.subscribe(listener), () => settings.current);
  const devices = useAudioDevices();
  const load = useSpeechModelLoad(loads, "voice");
  const move = useRuntimeMove(speech, settings, runtimes);
  const sample = useVoiceSample(speech);
  const { models, progress, setups, install, setUpEngine, remove } = catalogue;
  const voiceModels = models.filter((model) => model.kind === "voice");
  const installed = voiceModels.filter((model) => model.installed);
  const voiceModel = voiceModels.find((model) => model.voices.some((voice) => voice.id === preference.voiceId));
  const paced = voiceModel?.paced !== false;
  const known = installed.some((model) => model.voices.some((voice) => voice.id === preference.voiceId));

  const tryVoice = (change: Partial<Pick<typeof preference, "voiceId" | "effect" | "effectStrength">> = {}): void => {
    const heard = { ...settings.current, ...change };

    void sample.play(heard.voiceId, heard.speed, { id: heard.effect, strength: heard.effectStrength });
  };

  return (
    <>
      <PageSection
        icon={Volume2}
        title={t("settings.voice")}
        actions={
          <Button type="button" variant="outline" size="sm" disabled={!known || sample.trying} onClick={() => tryVoice()}>
            {sample.trying ? <Loader2 aria-hidden="true" className="size-3.5 animate-spin motion-reduce:animate-none" /> : <Play aria-hidden="true" className="size-3.5" />}
            {t("settings.tryVoice")}
          </Button>
        }
      >
        <div className="flex flex-col items-center gap-5 md:flex-row md:items-start">
          {/* Droppy says the sample itself: pressing it plays the sample again. */}
          <SpeakingDroppy
            look={look ?? preference.look}
            phase={sample.phase}
            level={sample.level}
            onPlay={() => tryVoice()}
            bubble={preference.bubble}
            bubbleOpacity={preference.bubbleOpacity}
            opacity={preference.opacity}
            status={status}
            nameTagOn={preference.nameTag}
          />
          <div className="flex w-full min-w-0 flex-1 flex-col gap-4">
            {installed.length === 0 ? <p className="text-sm text-muted-foreground">{t("settings.noVoice")}</p> : (
              <VoiceChoice
                models={installed}
                value={preference.voiceId}
                onChange={(voiceId) => {
                  void settings.update({ voiceId });
                  tryVoice({ voiceId });
                }}
              />
            )}
            {load !== null && <ModelLoadLine shown={load.shown} share={load.share} />}
            <SettingField label={t("effects.title")}>
              <VoiceEffectChoice
                effect={preference.effect}
                strength={preference.effectStrength}
                onChange={(change) => {
                  const heard = { ...settings.current, ...change };

                  void settings.update(change);
                  // A strength is heard on the sample playing now; a new effect says the sample with it.
                  sample.tune({ id: heard.effect, strength: heard.effectStrength });

                  if (change.effect !== undefined && change.effect !== "none") {
                    tryVoice(change);
                  }
                }}
              />
            </SettingField>
            <div className="flex flex-col">
              <SettingLine label={t("settings.speed")} value={paced ? `${preference.speed.toFixed(2)}×` : t("settings.ownSpeed")}>
                <Slider
                  min={SPEECH_SPEED.min}
                  max={SPEECH_SPEED.max}
                  step={SPEECH_SPEED.step}
                  value={[preference.speed]}
                  disabled={!paced}
                  onValueChange={([speed]) => speed !== undefined && void settings.update({ speed })}
                  aria-label={t("settings.speed")}
                />
              </SettingLine>
              <SettingLine label={t("inspector.volume")} value={`${Math.round(preference.volume * 100)}%`}>
                <Slider
                  min={0}
                  max={100}
                  step={5}
                  value={[Math.round(preference.volume * 100)]}
                  onValueChange={([volume]) => volume !== undefined && void settings.update({ volume: volume / 100 })}
                  aria-label={t("inspector.volume")}
                />
              </SettingLine>
            </div>
          </div>
        </div>
      </PageSection>
      <PageSection icon={Speaker} title={t("settings.outputTitle")}>
        <SettingField label={t("devices.output")}>
          <AudioDeviceChoice kind="output" label={t("devices.output")} devices={devices.outputs} value={preference.outputDevice} onChange={(outputDevice) => void settings.update({ outputDevice })} />
        </SettingField>
        {voiceModel !== undefined && voiceModel.runtimes.length > 0 && (
          <SettingField label={t("settings.runsOn")} hint={t("settings.runsOnHint")}>
            <RuntimePicker
              model={voiceModel}
              chosen={runtimes.choices?.voice ?? DETECT_RUNTIME}
              label={t("settings.runsOn")}
              disabled={progress.size > 0}
              onChoose={(runtime) => void move("voice", voiceModel, runtime)}
            />
          </SettingField>
        )}
      </PageSection>
      <PageSection icon={AudioLines} title={t("settings.allVoices")}>
        <div className="flex flex-col gap-1">
          {voiceModels.map((model) => (
            <SpeechModelRow
              key={model.id}
              model={model}
              selectable={false}
              progress={progress.get(model.id)}
              setup={setups.get(model.id)}
              actions={{
                busy: progress.size > 0 || setups.size > 0,
                onInstall: () => void install([model.id]),
                onSetUp: () => void setUpEngine(model.id),
                onRemove: () => remove(model.id),
              }}
            />
          ))}
        </div>
      </PageSection>
    </>
  );
}
