import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import type { SpeechEngineSetupStep } from "@/Application/Speech/Interfaces/SpeechEngineSetupStep";
import type { SpeechInstallProgress } from "@/Application/Speech/Interfaces/SpeechInstallProgress";
import type { SpeechModelInfo } from "@/Application/Speech/Interfaces/SpeechModelInfo";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

/** A failure is told as a notification; the actions answer whether they went through. */
export function useSpeechModels(speech: SpeechPort): {
  readonly models: readonly SpeechModelInfo[];
  readonly loaded: boolean;
  readonly progress: ReadonlyMap<string, SpeechInstallProgress>;
  readonly setups: ReadonlyMap<string, SpeechEngineSetupStep>;
  /** One after another; true when all of them are installed. */
  readonly install: (ids: readonly string[]) => Promise<boolean>;
  readonly setUpEngine: (id: string) => Promise<boolean>;
  /** Its progress shown as an install. */
  readonly installRuntime: (id: string, runtime: string) => Promise<boolean>;
  /** Where each model runs changes with the runtime choices. */
  readonly refresh: () => Promise<readonly SpeechModelInfo[]>;
  readonly remove: (id: string) => void;
}
{
  const { t } = useTranslation("voice");
  const { notify } = useNotifications();
  const [models, setModels] = useState<readonly SpeechModelInfo[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [progress, setProgress] = useState<ReadonlyMap<string, SpeechInstallProgress>>(new Map());
  const [setups, setSetups] = useState<ReadonlyMap<string, SpeechEngineSetupStep>>(new Map());

  const refresh = useCallback(async (): Promise<readonly SpeechModelInfo[]> => {
    try {
      const read = await speech.speechCatalog();
      setModels(read);
      setLoaded(true);

      return read;
    } catch (error) {
      notify(String(error), { tone: "error" });

      return [];
    }
  }, [notify, speech]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const install = useCallback(async (ids: readonly string[]): Promise<boolean> => {
    let done = true;

    for (const id of ids) {
      if (models.find((model) => model.id === id)?.installed === true) {
        continue;
      }

      setProgress((current) => new Map(current).set(id, { id, received: 0, total: null, unpacking: false }));

      try {
        await speech.installSpeechModel(id, (step) => setProgress((current) => new Map(current).set(id, step)));
      } catch (error) {
        done = false;
        notify(t("settings.installFailed", { message: error instanceof Error ? error.message : String(error) }), { tone: "error" });
      } finally {
        setProgress((current) => {
          const next = new Map(current);
          next.delete(id);

          return next;
        });
      }
    }

    const read = await refresh();

    return done && ids.every((id) => read.find((model) => model.id === id)?.installed === true);
  }, [models, notify, refresh, speech, t]);

  const setUpEngine = useCallback(async (id: string): Promise<boolean> => {
    setSetups((current) => new Map(current).set(id, { id, step: "python", share: 0 }));

    try {
      await speech.setUpSpeechEngine(id, (step) => setSetups((current) => new Map(current).set(id, step)));
      notify(t("settings.engineReady"), { tone: "success" });
    } catch (error) {
      notify(t("settings.engineSetupFailed", { message: error instanceof Error ? error.message : String(error) }), { tone: "error" });
    } finally {
      setSetups((current) => {
        const next = new Map(current);
        next.delete(id);

        return next;
      });
    }

    const read = await refresh();

    return read.find((model) => model.id === id)?.engineMissing === false;
  }, [notify, refresh, speech, t]);

  const installRuntime = useCallback(async (id: string, runtime: string): Promise<boolean> => {
    setProgress((current) => new Map(current).set(id, { id, received: 0, total: null, unpacking: false }));

    try {
      await speech.installSpeechRuntime(id, runtime, (step) => setProgress((current) => new Map(current).set(id, step)));

      return true;
    } catch (error) {
      notify(t("settings.installFailed", { message: error instanceof Error ? error.message : String(error) }), { tone: "error" });

      return false;
    } finally {
      setProgress((current) => {
        const next = new Map(current);
        next.delete(id);

        return next;
      });

      await refresh();
    }
  }, [notify, refresh, speech, t]);

  const remove = useCallback((id: string): void => {
    void speech.removeSpeechModel(id).then(refresh, (error: unknown) => notify(String(error), { tone: "error" }));
  }, [notify, refresh, speech]);

  return { models, loaded, progress, setups, install, setUpEngine, installRuntime, refresh, remove };
}
