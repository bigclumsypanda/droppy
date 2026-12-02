import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import type { SpeechModelInfo } from "@/Application/Speech/Interfaces/SpeechModelInfo";
import type { SpeechRuntimeChoices } from "@/Application/Speech/Interfaces/SpeechRuntimeChoices";
import type { SpeechRuntimePart } from "@/Application/Speech/Types/SpeechRuntimePart";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

/**
 * Choosing a place first downloads what the model still needs there (Whisper's full-precision files for DirectML),
 * then keeps the choice and reads the catalogue again; it answers whether the choice went through.
 */
export function useSpeechRuntimes(speech: SpeechPort, models: {
  readonly installRuntime: (id: string, runtime: string) => Promise<boolean>;
  readonly refresh: () => Promise<readonly SpeechModelInfo[]>;
}): {
  readonly choices: SpeechRuntimeChoices | null;
  readonly choose: (part: SpeechRuntimePart, model: SpeechModelInfo | undefined, runtime: string) => Promise<boolean>;
}
{
  const { t } = useTranslation("voice");
  const { notify } = useNotifications();
  const [choices, setChoices] = useState<SpeechRuntimeChoices | null>(null);
  const { installRuntime, refresh } = models;

  useEffect(() => {
    let live = true;

    speech.speechRuntimes().then((read) => live && setChoices(read), (error: unknown) => console.warn("[droppy] the speech runtimes could not be read", error));

    return () => {
      live = false;
    };
  }, [speech]);

  const choose = useCallback(async (part: SpeechRuntimePart, model: SpeechModelInfo | undefined, runtime: string): Promise<boolean> => {
    const place = model?.runtimes.find((candidate) => candidate.id === runtime);

    if (model !== undefined && model.installed && place !== undefined && place.downloadMb > 0 && !(await installRuntime(model.id, runtime))) {
      return false;
    }

    try {
      await speech.chooseSpeechRuntime(part, runtime);
      setChoices(await speech.speechRuntimes());
      await refresh();

      return true;
    } catch (error) {
      notify(t("settings.runtimeFailed", { message: error instanceof Error ? error.message : String(error) }), { tone: "error" });

      return false;
    }
  }, [installRuntime, notify, refresh, speech, t]);

  return { choices, choose };
}
