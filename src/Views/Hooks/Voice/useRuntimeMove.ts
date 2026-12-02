import { useTranslation } from "react-i18next";

import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import { DETECT_LANGUAGE } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import type { SpeechModelInfo } from "@/Application/Speech/Interfaces/SpeechModelInfo";
import type { SpeechRuntimePart } from "@/Application/Speech/Types/SpeechRuntimePart";
import type { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

import type { useSpeechRuntimes } from "./useSpeechRuntimes";

/** Moving a model to another place, then loading it there while its part is on, so the first words do not wait. */
export function useRuntimeMove(
  speech: SpeechPort,
  settings: SpeechSettingsStore,
  runtimes: ReturnType<typeof useSpeechRuntimes>,
): (part: SpeechRuntimePart, model: SpeechModelInfo, runtime: string) => Promise<void>
{
  const { t } = useTranslation("voice");
  const { notify } = useNotifications();

  return async (part, model, runtime) => {
    if (!(await runtimes.choose(part, model, runtime)) || !model.installed) {
      return;
    }

    const preference = settings.current;
    const failed = (error: unknown): void => notify(t("settings.runtimeFailed", { message: error instanceof Error ? error.message : String(error) }), { tone: "error" });

    if (part === "recognizer" && preference.listeningOn) {
      const asked = preference.recognitionLanguage;
      const language = model.languageChoice && model.languages.includes(asked) ? asked : DETECT_LANGUAGE;

      await speech.loadRecognizer(model.id, language).catch(failed);
    }

    if (part === "voice" && preference.speakingOn) {
      await speech.prepareVoice(preference.voiceId).catch(failed);
    }
  };
}
