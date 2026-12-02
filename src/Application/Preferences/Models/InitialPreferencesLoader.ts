import { LanguageDetector } from "@/Shared/Language/Models/LanguageDetector";
import type { Language } from "@/Shared/Language/Types/Language";

import type { InitialPreferences } from "../Interfaces/InitialPreferences";
import type { PreferencesService } from "../Interfaces/PreferencesService";

/**
 * For the first render. An explicit persisted choice always wins; an absent one falls back to system detection and is
 * never silently overridden later.
 */
export class InitialPreferencesLoader
{
  static async load(preferences: PreferencesService, detectLanguage: () => Language = () => LanguageDetector.detectInitial()): Promise<InitialPreferences>
  {
    const [locale, themeMode, colorSet, interfaceScale] = await Promise.all([
      preferences.getLocale(),
      preferences.getThemeMode(),
      preferences.getColorSet(),
      preferences.getInterfaceScale(),
    ]);

    return {
      locale: locale ?? detectLanguage(),
      themeMode,
      colorSet,
      interfaceScale,
    };
  }
}
