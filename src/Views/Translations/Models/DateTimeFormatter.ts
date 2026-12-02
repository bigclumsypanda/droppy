import type { Language } from "@/Shared/Language/Types/Language";

import { LANGUAGE_LOCALE_TAGS } from "../Config/LocaleTags";

/**
 * Format with `Intl.DateTimeFormat` and interpolate the string (`t("chat:message.time", { time })`); never concatenate
 * raw timestamps into translated strings.
 */
export class DateTimeFormatter
{
  static localeTag(language: Language): string
  {
    return LANGUAGE_LOCALE_TAGS[language] ?? LANGUAGE_LOCALE_TAGS.en;
  }

  /** "14:05" / "2:05 PM". */
  static formatTime(value: Date | number | string, language: Language, options: Intl.DateTimeFormatOptions = {}): string
  {
    return DateTimeFormatter.formatDateTime(value, language, { hour: "2-digit", minute: "2-digit", ...options });
  }

  static formatDateTime(value: Date | number | string, language: Language, options: Intl.DateTimeFormatOptions = {}): string
  {
    const date = value instanceof Date ? value : new Date(value);

    return new Intl.DateTimeFormat(DateTimeFormatter.localeTag(language), options).format(date);
  }

  /** "now", "5 minutes ago", "yesterday"; in days past a week. */
  static formatRelative(value: number, now: number, language: Language): string
  {
    const format = new Intl.RelativeTimeFormat(DateTimeFormatter.localeTag(language), { numeric: "auto" });
    const seconds = Math.round((value - now) / 1000);
    const steps: readonly (readonly [Intl.RelativeTimeFormatUnit, number])[] = [["second", 60], ["minute", 60], ["hour", 24], ["day", Number.POSITIVE_INFINITY]];
    let amount = seconds;

    for (const [unit, size] of steps) {
      if (Math.abs(amount) < size) {
        return unit === "second" && Math.abs(amount) < 10 ? format.format(0, "second") : format.format(amount, unit);
      }

      amount = Math.round(amount / size);
    }

    return format.format(amount, "day");
  }
}
