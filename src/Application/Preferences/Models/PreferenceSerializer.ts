import { LanguageDetector } from "@/Shared/Language/Models/LanguageDetector";

import { CURRENT_PREFERENCES_VERSION } from "../Config/SerializationConfig";
import type { AppPreferenceValue } from "../Interfaces/AppPreferenceValue";
import { PreferenceValueValidator } from "./PreferenceValueValidator";
import { SpeechPreferenceReader } from "./SpeechPreferenceReader";

/**
 * Pure, so migration is unit-testable. Decoding is strict: corrupt JSON, an unknown future version or an unusable shape
 * is null, so callers fall back to defaults and the next write replaces the bad payload.
 */
export class PreferenceSerializer
{
  static encode(value: AppPreferenceValue): string
  {
    return JSON.stringify(value);
  }

  /** Null when nothing usable is stored. */
  static decode(raw: string): AppPreferenceValue | null
  {
    let parsed: unknown;

    try {
      parsed = JSON.parse(raw);
    } catch {
      return null;
    }

    return PreferenceSerializer.migrate(parsed);
  }

  /** `version: 1` (current): known fields are validated and copied; no `version` or any other one: null, never guessed. */
  static migrate(value: unknown): AppPreferenceValue | null
  {
    if (typeof value !== "object" || value === null) {
      return null;
    }

    const record = value as Readonly<Record<string, unknown>>;
    const version = record["version"];

    if (version !== CURRENT_PREFERENCES_VERSION) {
      return null;
    }

    return PreferenceSerializer.normalize(record);
  }

  private static normalize(record: Readonly<Record<string, unknown>>): AppPreferenceValue | null
  {
    const {
      locale,
      themeMode,
      colorSet,
      interfaceScale,
      window: windowPreference,
      updates,
      filesPage,
      panelFolds,
      workspaceLayout,
      experimental,
      onboarding,
      speech,
    } = record;

    const value: AppPreferenceValue = {
      version: CURRENT_PREFERENCES_VERSION,
      ...(LanguageDetector.isSupported(locale) ? { locale } : {}),
      ...(PreferenceValueValidator.isThemeMode(themeMode) ? { themeMode } : {}),
      ...(PreferenceValueValidator.isColorSet(colorSet) ? { colorSet } : {}),
      ...(PreferenceValueValidator.isInterfaceScale(interfaceScale) ? { interfaceScale } : {}),
      ...(PreferenceValueValidator.isWindowPreference(windowPreference) ? { window: windowPreference } : {}),
      ...(PreferenceValueValidator.isAppUpdatesPreference(updates) ? { updates } : {}),
      ...(PreferenceValueValidator.isFilesPagePreference(filesPage) ? { filesPage } : {}),
      ...(PreferenceValueValidator.isPanelFoldsPreference(panelFolds) ? { panelFolds } : {}),
      ...(PreferenceValueValidator.isWorkspaceLayoutPreference(workspaceLayout) ? { workspaceLayout } : {}),
      ...PreferenceSerializer.experimentalSlot(experimental),
      ...(PreferenceValueValidator.isOnboardingPreference(onboarding) ? { onboarding } : {}),
      ...PreferenceSerializer.speechSlot(speech),
    };

    if (Object.keys(value).length === 1) {
      return null;
    }

    return value;
  }

  /** Known experiments only: one a newer build added is off here. */
  private static experimentalSlot(value: unknown): Pick<AppPreferenceValue, "experimental">
  {
    const experimental = PreferenceValueValidator.experimentalFeatures(value);

    return experimental === null ? {} : { experimental };
  }

  /** In today's shape, whichever version wrote them. */
  private static speechSlot(value: unknown): Pick<AppPreferenceValue, "speech">
  {
    const speech = SpeechPreferenceReader.read(value);

    return speech === null ? {} : { speech };
  }
}
