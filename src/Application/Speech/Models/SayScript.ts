import type { SayEmotion } from "@/Application/Agents/Types/SayEmotion";

import type { SayLine } from "../Interfaces/SayLine";
import { SayEmotionReader } from "./SayEmotionReader";
import { SpokenLanguageCode } from "./SpokenLanguageCode";

/**
 * The shape is `lines: [{ "happy": "…" }, { "curious": "…" }]`, read forgivingly as small models bend it: several
 * feelings in one object, `{ emotion, text }`, `[feeling, words]` pairs, plain strings, the list as a JSON string, or
 * only `text`. While streaming, a line's words only grow and keep their `id`, so nothing is spoken twice.
 */
export class SayScript
{
  static read(args: unknown): readonly SayLine[]
  {
    if (!SayScript.isRecord(args)) {
      return [];
    }

    const lines = SayScript.entries(args["lines"]).map((line, index) => ({ ...line, id: String(index) }));
    const text = args["text"];

    // Plain words, with the one feeling a call may name beside them.
    return typeof text === "string" ? [...lines, { ...SayScript.line(SayEmotionReader.read(args["emotion"]) ?? "neutral", text, SpokenLanguageCode.normalize(args["lang"])), id: "text" }] : lines;
  }

  static text(args: unknown): string
  {
    return SayScript.read(args).map((line) => line.text.trim()).filter((text) => text.length > 0).join(" ");
  }

  private static entries(value: unknown): readonly Omit<SayLine, "id">[]
  {
    if (typeof value === "string") {
      return SayScript.written(value);
    }

    if (Array.isArray(value)) {
      return (value as unknown[]).flatMap((entry) => SayScript.entry(entry));
    }

    return SayScript.entry(value);
  }

  /** JSON when it reads as JSON, else plain words. */
  private static written(value: string): readonly Omit<SayLine, "id">[]
  {
    if (/^\s*[[{]/u.test(value)) {
      try {
        return SayScript.entries(JSON.parse(value) as unknown);
      } catch {
        // Not JSON after all (or still being written): plain words.
      }
    }

    return [SayScript.line("neutral", value)];
  }

  private static entry(entry: unknown): readonly Omit<SayLine, "id">[]
  {
    if (typeof entry === "string") {
      return [SayScript.line("neutral", entry)];
    }

    if (Array.isArray(entry)) {
      const [feeling, words] = entry as unknown[];

      return typeof words === "string" ? [SayScript.line(SayEmotionReader.read(feeling) ?? "neutral", words)] : [];
    }

    if (!SayScript.isRecord(entry)) {
      return [];
    }

    if (typeof entry["text"] === "string") {
      return [SayScript.line(SayEmotionReader.read(entry["emotion"]) ?? "neutral", entry["text"], SpokenLanguageCode.normalize(entry["lang"] ?? entry["language"]))];
    }

    // A line may name its language: {"happy": "Guten Tag", "lang": "de"}.
    const language = SpokenLanguageCode.normalize(entry["lang"] ?? entry["language"]);
    const words = Object.entries(entry).filter(([key]) => key !== "lang" && key !== "language");

    return words.flatMap(([feeling, text]) => typeof text === "string" ? [SayScript.line(SayEmotionReader.read(feeling) ?? "neutral", text, language)] : []);
  }

  private static line(emotion: SayEmotion, text: string, language: string | null = null): Omit<SayLine, "id">
  {
    return language === null ? { emotion, text } : { emotion, text, language };
  }

  private static isRecord(value: unknown): value is Readonly<Record<string, unknown>>
  {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }
}
