import { FlaskConical, Languages, Mic } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import { DETECT_RUNTIME } from "@/Application/Preferences/Config/SpeechRuntimeConfig";
import { PageSection } from "@/Views/Components/App/PageSection";
import { Switch } from "@/Views/Components/Ui/switch";
import { AudioDeviceChoice } from "@/Views/Components/Voice/AudioDeviceChoice";
import { LanguageChoice } from "@/Views/Components/Voice/LanguageChoice";
import { ListenTimeoutChoice } from "@/Views/Components/Voice/ListenTimeoutChoice";
import { ModelLoadLine } from "@/Views/Components/Voice/ModelLoadLine";
import { RuntimePicker } from "@/Views/Components/Voice/RuntimePicker";
import { SettingField } from "@/Views/Components/Voice/SettingField";
import { SettingLine } from "@/Views/Components/Voice/SettingLine";
import { SpeechModelRow } from "@/Views/Components/Voice/SpeechModelRow";
import { useAudioDevices } from "@/Views/Hooks/Voice/useAudioDevices";
import { useRuntimeMove } from "@/Views/Hooks/Voice/useRuntimeMove";
import { useSpeechModelLoad } from "@/Views/Hooks/Voice/useSpeechModelLoad";
import type { useSpeechModels } from "@/Views/Hooks/Voice/useSpeechModels";
import type { useSpeechRuntimes } from "@/Views/Hooks/Voice/useSpeechRuntimes";
import { VOICE_ACTIVITY_MODEL_ID } from "@/Views/Models/Voice/Config/SpeechModelConfig";
import type { SpeechModelLoads } from "@/Views/Models/Voice/SpeechModelLoads";
import type { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";

export function ListeningSettings({ speech, settings, loads, catalogue, runtimes }: {
  readonly speech: SpeechPort;
  readonly settings: SpeechSettingsStore;
  readonly loads: SpeechModelLoads;
  readonly catalogue: ReturnType<typeof useSpeechModels>;
  readonly runtimes: ReturnType<typeof useSpeechRuntimes>;
})
{
  const { t } = useTranslation("voice");
  const preference = useSyncExternalStore((listener) => settings.subscribe(listener), () => settings.current);
  const devices = useAudioDevices();
  const load = useSpeechModelLoad(loads, "recognizer");
  const move = useRuntimeMove(speech, settings, runtimes);
  const { models, progress, setups, install, setUpEngine, remove } = catalogue;
  const recognizers = models.filter((model) => model.kind === "recognizer");
  const recognizer = recognizers.find((model) => model.id === preference.recognizerId);

  return (
    <>
      <PageSection icon={Mic} title={t("settings.microphoneTitle")}>
        <SettingField label={t("devices.input")}>
          <AudioDeviceChoice
            kind="input"
            label={t("devices.input")}
            devices={devices.inputs}
            onShown={devices.refresh}
            value={preference.inputDevice}
            onChange={(inputDevice) => void settings.update({ inputDevice })}
          />
        </SettingField>
        {recognizer?.languageChoice === true && (
          <SettingField label={t("settings.language")} hint={t("settings.languageHint")}>
            <LanguageChoice languages={recognizer.languages} value={preference.recognitionLanguage} onChange={(recognitionLanguage) => void settings.update({ recognitionLanguage })} />
          </SettingField>
        )}
        <div className="flex flex-col">
          <SettingLine label={t("inspector.handsFree")} hint={t("settings.autoListenHint")}>
            <Switch checked={preference.autoListen} onCheckedChange={(autoListen) => void settings.update({ autoListen })} aria-label={t("inspector.handsFree")} />
          </SettingLine>
          <SettingLine label={t("inspector.bargeIn")} hint={t("inspector.bargeInHint")}>
            <Switch checked={preference.bargeIn} onCheckedChange={(bargeIn) => void settings.update({ bargeIn })} aria-label={t("inspector.bargeIn")} />
          </SettingLine>
        </div>
        <SettingField label={t("settings.listenTimeout")} hint={t("settings.listenTimeoutHint")}>
          <ListenTimeoutChoice value={preference.listenTimeoutMinutes} onChange={(listenTimeoutMinutes) => void settings.update({ listenTimeoutMinutes })} />
        </SettingField>
      </PageSection>
      <PageSection icon={Languages} title={t("settings.recognizerTitle")}>
        <RadioGroupPrimitive.Root
          aria-label={t("settings.recognizerTitle")}
          value={preference.recognizerId}
          onValueChange={(recognizerId) => void settings.update({ recognizerId })}
          className="flex flex-col gap-1"
        >
          {recognizers.map((model) => (
            <SpeechModelRow
              key={model.id}
              model={model}
              progress={progress.get(model.id)}
              setup={setups.get(model.id)}
              actions={{
                busy: progress.size > 0 || setups.size > 0,
                onInstall: () => void install([model.id, VOICE_ACTIVITY_MODEL_ID]),
                onSetUp: () => void setUpEngine(model.id),
                onRemove: () => remove(model.id),
              }}
            />
          ))}
        </RadioGroupPrimitive.Root>
        {load !== null && <ModelLoadLine shown={load.shown} share={load.share} />}
        {recognizer !== undefined && recognizer.runtimes.length > 0 && (
          <SettingField label={t("settings.runsOn")} hint={t("settings.runsOnHint")}>
            <RuntimePicker
              model={recognizer}
              chosen={runtimes.choices?.recognizer ?? DETECT_RUNTIME}
              label={t("settings.runsOn")}
              disabled={progress.size > 0}
              onChoose={(runtime) => void move("recognizer", recognizer, runtime)}
            />
          </SettingField>
        )}
      </PageSection>
      <PageSection icon={FlaskConical} title={t("settings.experimentTitle")}>
        <SettingLine label={t("settings.sendAudio")} hint={t("settings.experimentDescription")}>
          <Switch checked={preference.sendAudioToModel} onCheckedChange={(sendAudioToModel) => void settings.update({ sendAudioToModel })} aria-label={t("settings.sendAudio")} />
        </SettingLine>
      </PageSection>
    </>
  );
}
