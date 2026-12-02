import type { Language } from "@/Shared/Language/Types/Language";

import type { ColorSet } from "../Types/ColorSet";
import type { PreferenceLoadState } from "../Types/PreferenceLoadState";
import type { ThemeMode } from "../Types/ThemeMode";
import type { AppPreferenceValue } from "./AppPreferenceValue";
import type { AppUpdatesPreference } from "./AppUpdatesPreference";
import type { ExperimentalFeaturesPreference } from "./ExperimentalFeaturesPreference";
import type { FilesPagePreference } from "./FilesPagePreference";
import type { OnboardingPreference } from "./OnboardingPreference";
import type { PanelFoldsPreference } from "./PanelFoldsPreference";
import type { SpeechPreference } from "./SpeechPreference";
import type { WorkspaceLayoutPreference } from "./WorkspaceLayoutPreference";

export interface PreferencesService
{
  /**
   * Null when unset (first startup → `LanguageDetector.detectInitial`). Getters never throw: an unreadable index falls back
   * to defaults so the app still opens. Setters throw a typed persistence error on failure.
   */
  getLocale(): Promise<Language | null>;
  setLocale(locale: Language): Promise<void>;
  /** `"system"` when unset or unreadable. */
  getThemeMode(): Promise<ThemeMode>;
  setThemeMode(mode: ThemeMode): Promise<void>;
  getColorSet(): Promise<ColorSet>;
  setColorSet(colorSet: ColorSet): Promise<void>;
  getInterfaceScale(): Promise<number>;
  setInterfaceScale(scale: number): Promise<void>;
  getAppUpdates(): Promise<AppUpdatesPreference>;
  setAppUpdates(updates: AppUpdatesPreference): Promise<void>;
  getSpeech(): Promise<SpeechPreference>;
  setSpeech(speech: SpeechPreference): Promise<void>;
  getFilesPage(): Promise<FilesPagePreference>;
  setFilesPage(filesPage: FilesPagePreference): Promise<void>;
  getWorkspaceLayout(): Promise<WorkspaceLayoutPreference>;
  setWorkspaceLayout(layout: WorkspaceLayoutPreference): Promise<void>;
  getPanelFolds(): Promise<PanelFoldsPreference>;
  setPanelFolds(panelFolds: PanelFoldsPreference): Promise<void>;
  getExperimentalFeatures(): Promise<ExperimentalFeaturesPreference>;
  setExperimentalFeatures(experimental: ExperimentalFeaturesPreference): Promise<void>;
  getOnboarding(): Promise<OnboardingPreference>;
  setOnboarding(onboarding: OnboardingPreference): Promise<void>;
  /** For diagnostics and tests; null when unset or unreadable. */
  getStored(): Promise<AppPreferenceValue | null>;
  /**
   * Tells "no row yet" (`missing`) from a row nothing usable decodes from (`unusable`: corrupt JSON, unknown future
   * version, empty payload) and from an unreadable index (`unavailable`).
   */
  getLoadState(): Promise<PreferenceLoadState>;
}
