import { useCallback, useContext, useEffect, useState } from "react";

import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import { FIRST_RUN_SETUP_VERSION } from "@/Application/Preferences/Config/OnboardingPreferenceConfig";
import { TITLES_MODEL_ID } from "@/Views/Models/Voice/Config/SpeechModelConfig";
import { PreferencesContext } from "@/Views/Providers/Preferences/preferences-context";

/**
 * Opening it again is the user's own choice and changes nothing stored. Without a preferences service there is nothing
 * to set up. It also shows again at start while the title model every install has is missing, so the voice step
 * downloads it.
 */
export function useFirstRunSetup(speech: Pick<SpeechPort, "speechCatalog"> | null = null): {
  readonly state: "unknown" | "open" | "done";
  readonly finish: () => void;
  readonly reopen: () => void;
}
{
  const preferences = useContext(PreferencesContext);
  const [state, setState] = useState<"unknown" | "open" | "done">(preferences === null ? "done" : "unknown");

  useEffect(() => {
    if (preferences === null) {
      return;
    }

    let live = true;

    void Promise.all([preferences.getOnboarding(), missingModel(speech)]).then(([stored, missing]) => {
      const shown = (stored.setup ?? 0) >= FIRST_RUN_SETUP_VERSION && !missing ? "done" : "open";

      // Opened again from Settings while the preferences were read: that stays.
      if (live) {
        setState((current) => (current === "unknown" ? shown : current));
      }
    });

    return () => {
      live = false;
    };
  }, [preferences, speech]);

  const finish = useCallback((): void => {
    setState("done");

    if (preferences === null) {
      return;
    }

    void preferences.getOnboarding()
      .then((stored) => preferences.setOnboarding({ ...stored, setup: FIRST_RUN_SETUP_VERSION }))
      .catch((error: unknown) => console.warn("[droppy] failed to keep the first-run setup as finished", error));
  }, [preferences]);

  const reopen = useCallback((): void => setState("open"), []);

  return { state, finish, reopen };
}

/** A catalogue that cannot be read misses nothing. */
function missingModel(speech: Pick<SpeechPort, "speechCatalog"> | null): Promise<boolean>
{
  if (speech === null) {
    return Promise.resolve(false);
  }

  return speech.speechCatalog().then((models) => models.some((model) => model.id === TITLES_MODEL_ID && !model.installed), () => false);
}
