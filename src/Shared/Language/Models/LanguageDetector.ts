import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGE_SET } from "../Config/SupportedLanguages";
import type { Language } from "../Types/Language";

/**
 * First startup detects a locale from `navigator.language`; a language the user picks explicitly is persisted and
 * always wins over detection.
 */
export class LanguageDetector
{
  static isSupported(value: unknown): value is Language
  {
    return typeof value === "string" && SUPPORTED_LANGUAGE_SET.has(value);
  }

  /** Unsupported tags and undefined input fall back to `DEFAULT_LANGUAGE`. */
  static detectInitial(navigatorLanguage?: string): Language
  {
    const runtimeLanguage = typeof navigator === "undefined" ? undefined : navigator.language;
    const tag = navigatorLanguage ?? runtimeLanguage ?? DEFAULT_LANGUAGE;
    const primary = tag.split("-")[0]?.toLowerCase();

    return LanguageDetector.isSupported(primary) ? primary : DEFAULT_LANGUAGE;
  }
}
