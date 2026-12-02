import { Download } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import { DEFAULT_RECOGNIZER_ID } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";
import { PageSection } from "@/Views/Components/App/PageSection";
import { Button } from "@/Views/Components/Ui/button";
import { useSpeechModels } from "@/Views/Hooks/Voice/useSpeechModels";
import { useSpeechRuntimes } from "@/Views/Hooks/Voice/useSpeechRuntimes";
import { RAIL_PAGE_COLUMN } from "@/Views/Models/App/Config/RailPageLayout";
import type { CompanionStatusStore } from "@/Views/Models/Voice/CompanionStatusStore";
import { RECOMMENDED_VOICE_MODEL_ID, VOICE_ACTIVITY_MODEL_ID } from "@/Views/Models/Voice/Config/SpeechModelConfig";
import type { SpeechModelLoads } from "@/Views/Models/Voice/SpeechModelLoads";
import type { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";

import { ListeningSettings } from "./ListeningSettings";
import { SpeakingSettings } from "./SpeakingSettings";

const RECOMMENDED = [DEFAULT_RECOGNIZER_ID, VOICE_ACTIVITY_MODEL_ID, RECOMMENDED_VOICE_MODEL_ID];

export function VoiceSettingsPage({ speech, settings, loads, part, status, look }: {
  readonly speech: SpeechPort;
  readonly settings: SpeechSettingsStore;
  readonly status?: CompanionStatusStore;
  /** The open chat's companion, for the voice's preview. */
  readonly look?: CompanionLook;
  /** A voice or an ear picked here loads before it is heard. */
  readonly loads: SpeechModelLoads;
  readonly part: "listening" | "speaking";
})
{
  const { t } = useTranslation("voice");
  const catalogue = useSpeechModels(speech);
  const runtimes = useSpeechRuntimes(speech, catalogue);
  const { models, progress, install } = catalogue;
  const missing = RECOMMENDED.filter((id) => models.find((model) => model.id === id)?.installed !== true);
  const listening = part === "listening";

  return (
    <div className="h-full overflow-y-auto">
      <div className={`${RAIL_PAGE_COLUMN} flex flex-col gap-4 px-6 py-6`} data-testid={listening ? "listening-settings" : "speaking-settings"}>
        <h1 className="text-xl font-semibold tracking-tight">{t(listening ? "settings.listeningTitle" : "settings.speakingTitle")}</h1>
        {missing.length > 0 && models.length > 0 && (
          <PageSection
            icon={Download}
            title={t("settings.quickTitle")}
            description={t("settings.quickDescription")}
            actions={<Button type="button" onClick={() => void install(missing)} disabled={progress.size > 0}>{t("settings.installRecommended")}</Button>}
          />
        )}
        {listening && <ListeningSettings speech={speech} settings={settings} loads={loads} catalogue={catalogue} runtimes={runtimes} />}
        {!listening && (
          <SpeakingSettings
            speech={speech}
            settings={settings}
            loads={loads}
            catalogue={catalogue}
            runtimes={runtimes}
            {...(status === undefined ? {} : { status })}
            {...(look === undefined ? {} : { look })}
          />
        )}
      </div>
    </div>
  );
}
