import type { PreferenceRepository } from "@/Application/Persistence/Interfaces/PreferenceRepository";

import { DEFAULT_APP_UPDATES_PREFERENCE } from "../Config/AppUpdatesPreferenceConfig";
import { DEFAULT_COLOR_SET } from "../Config/ColorSets";
import { DEFAULT_EXPERIMENTAL_FEATURES_PREFERENCE } from "../Config/ExperimentalFeatures";
import { DEFAULT_FILES_PAGE_PREFERENCE } from "../Config/FilesPagePreferenceConfig";
import { DEFAULT_INTERFACE_SCALE } from "../Config/InterfaceScaleConfig";
import { DEFAULT_ONBOARDING_PREFERENCE } from "../Config/OnboardingPreferenceConfig";
import { DEFAULT_PANEL_FOLDS_PREFERENCE } from "../Config/PanelFoldsPreferenceConfig";
import { CURRENT_PREFERENCES_VERSION, PREFERENCES_KEY } from "../Config/SerializationConfig";
import { DEFAULT_SPEECH_PREFERENCE } from "../Config/SpeechPreferenceConfig";
import type { AppPreferenceValue } from "../Interfaces/AppPreferenceValue";
import type { AppUpdatesPreference } from "../Interfaces/AppUpdatesPreference";
import type { ExperimentalFeaturesPreference } from "../Interfaces/ExperimentalFeaturesPreference";
import type { FilesPagePreference } from "../Interfaces/FilesPagePreference";
import type { OnboardingPreference } from "../Interfaces/OnboardingPreference";
import type { PanelFoldsPreference } from "../Interfaces/PanelFoldsPreference";
import type { PreferencesService } from "../Interfaces/PreferencesService";
import type { SpeechPreference } from "../Interfaces/SpeechPreference";
import type { WorkspaceLayoutPreference } from "../Interfaces/WorkspaceLayoutPreference";
import type { ColorSet } from "../Types/ColorSet";
import type { PreferenceLoadState } from "../Types/PreferenceLoadState";
import type { ThemeMode } from "../Types/ThemeMode";
import { PreferenceSerializer } from "./PreferenceSerializer";

/**
 * Reads degrade to defaults so the app always opens; writes surface typed persistence errors without breaking the
 * session (theme and language still apply in memory).
 */
export class PreferencesServiceFactory
{
  static create(repository: PreferenceRepository): PreferencesService
  {
    // Serializes read-modify-write cycles: two overlapping `write()` calls could otherwise read the same snapshot and the
    // second commit would drop the first caller's slot.
    let writeQueue: Promise<void> = Promise.resolve();

    async function load(): Promise<PreferenceLoadState>
    {
      let raw: string | null;

      try {
        raw = await repository.get(PREFERENCES_KEY);
      } catch {
        // The index is disposable: an unreadable store degrades to defaults.
        return { status: "unavailable", value: null };
      }

      if (raw === null) {
        return { status: "missing", value: null };
      }

      const value = PreferenceSerializer.decode(raw);

      return value === null ? { status: "unusable", value: null } : { status: "ok", value };
    }

    async function read(): Promise<AppPreferenceValue | null>
    {
      return (await load()).value;
    }

    // Built from the stored value inside the queue, so two writers of one key never lose an update.
    type PreferencePatch = Partial<Omit<AppPreferenceValue, "version">>;

    async function writeNow(patch: PreferencePatch | ((current: AppPreferenceValue) => PreferencePatch)): Promise<void>
    {
      const current = (await read()) ?? { version: CURRENT_PREFERENCES_VERSION };

      const next: AppPreferenceValue = {
        ...current,
        ...(typeof patch === "function" ? patch(current) : patch),
        version: CURRENT_PREFERENCES_VERSION,
      };

      await repository.set(PREFERENCES_KEY, PreferenceSerializer.encode(next), new Date().toISOString());
    }

    function write(patch: PreferencePatch | ((current: AppPreferenceValue) => PreferencePatch)): Promise<void>
    {
      const task = writeQueue.then(() => writeNow(patch));
      // Keeps the chain alive after a failed write; the caller still sees the failure.
      writeQueue = task.then(() => undefined, () => undefined);

      return task;
    }

    return {
      async getLocale()
      {
        return (await read())?.locale ?? null;
      },
      async setLocale(locale)
      {
        await write({ locale });
      },
      async getThemeMode(): Promise<ThemeMode>
      {
        return (await read())?.themeMode ?? "system";
      },
      async setThemeMode(themeMode)
      {
        await write({ themeMode });
      },
      async getColorSet(): Promise<ColorSet>
      {
        return (await read())?.colorSet ?? DEFAULT_COLOR_SET;
      },
      async setColorSet(colorSet)
      {
        await write({ colorSet });
      },
      async getInterfaceScale(): Promise<number>
      {
        return (await read())?.interfaceScale ?? DEFAULT_INTERFACE_SCALE;
      },
      async setInterfaceScale(interfaceScale)
      {
        await write({ interfaceScale });
      },
      async getAppUpdates(): Promise<AppUpdatesPreference>
      {
        return (await read())?.updates ?? DEFAULT_APP_UPDATES_PREFERENCE;
      },
      async setAppUpdates(updates)
      {
        await write({ updates });
      },
      async getSpeech(): Promise<SpeechPreference>
      {
        const stored = (await read())?.speech;

        return stored ?? DEFAULT_SPEECH_PREFERENCE;
      },

      async setSpeech(speech)
      {
        await write({ speech });
      },

      async getFilesPage(): Promise<FilesPagePreference>
      {
        return (await read())?.filesPage ?? DEFAULT_FILES_PAGE_PREFERENCE;
      },
      async setFilesPage(filesPage)
      {
        await write({ filesPage });
      },
      async getWorkspaceLayout(): Promise<WorkspaceLayoutPreference>
      {
        return (await read())?.workspaceLayout ?? {};
      },
      async setWorkspaceLayout(workspaceLayout)
      {
        await write({ workspaceLayout });
      },
      async getPanelFolds(): Promise<PanelFoldsPreference>
      {
        return (await read())?.panelFolds ?? DEFAULT_PANEL_FOLDS_PREFERENCE;
      },
      async setPanelFolds(panelFolds)
      {
        await write({ panelFolds });
      },
      async getExperimentalFeatures(): Promise<ExperimentalFeaturesPreference>
      {
        return (await read())?.experimental ?? DEFAULT_EXPERIMENTAL_FEATURES_PREFERENCE;
      },
      async setExperimentalFeatures(experimental)
      {
        await write({ experimental });
      },
      async getOnboarding(): Promise<OnboardingPreference>
      {
        return (await read())?.onboarding ?? DEFAULT_ONBOARDING_PREFERENCE;
      },
      async setOnboarding(onboarding)
      {
        await write({ onboarding });
      },
      async getStored()
      {
        return read();
      },
      getLoadState()
      {
        return load();
      },
    };
  }
}
