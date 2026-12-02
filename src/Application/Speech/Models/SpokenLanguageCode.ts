export class SpokenLanguageCode
{
  /** Names a model may write instead of a code. */
  private static readonly NAMES: Readonly<Record<string, string>> = {
    english: "en",
    russian: "ru",
    ukrainian: "uk",
    german: "de",
    french: "fr",
    spanish: "es",
    italian: "it",
    portuguese: "pt",
    polish: "pl",
    dutch: "nl",
    turkish: "tr",
    chinese: "zh",
    japanese: "ja",
    korean: "ko",
    arabic: "ar",
    hindi: "hi",
  };

  /** `de`, `pt-BR` → `pt`, `English` → `en`; null for anything else. */
  static normalize(value: unknown): string | null
  {
    if (typeof value !== "string") {
      return null;
    }

    const trimmed = value.trim().toLowerCase();
    const named = SpokenLanguageCode.NAMES[trimmed];

    if (named !== undefined) {
      return named;
    }

    return /^[a-z]{2,3}(?:[-_][a-z0-9]+)*$/u.test(trimmed) ? trimmed.split(/[-_]/u)[0]! : null;
  }
}
