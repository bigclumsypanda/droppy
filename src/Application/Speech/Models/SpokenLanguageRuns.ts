import { SPOKEN_RUNS } from "../Config/SpokenRunsConfig";
import type { SpokenRun } from "../Interfaces/SpokenRun";
import type { SpokenScript } from "../Types/SpokenScript";
import { SpokenText } from "./SpokenText";

/**
 * So a Russian voice does not read "How are you?" with Russian sounds. English words in other speech are their own part
 * when they read as English (a function word, or five words or more); Russian words in English when two or more, or
 * quoted. Names and abbreviations (Python, Claude Code) stay in the sentence.
 */
export class SpokenLanguageRuns
{
  static split(text: string): readonly SpokenRun[]
  {
    const base = SpokenLanguageRuns.base(text);
    const foreign: SpokenScript = base === "en" ? "cyrillic" : "latin";
    const pieces = text.split(/(\s+)/u).filter((piece) => piece.length > 0);
    const runs: { text: string; foreign: boolean; words: number; quoted: boolean; spoken: boolean }[] = [];

    for (const piece of pieces) {
      const script = /^\s+$/u.test(piece) ? "none" : SpokenLanguageRuns.script(piece);
      const last = runs[runs.length - 1];
      // Spaces, numbers and dashes go with their run; a word of the other script opens or extends a foreign run.
      const isForeign = script === "none" ? last?.foreign ?? false : script === foreign;

      if (last !== undefined && last.foreign === isForeign) {
        last.text += piece;
        last.words += script === foreign ? 1 : 0;
        last.quoted ||= SpokenLanguageRuns.quoted(piece);
        last.spoken ||= SpokenLanguageRuns.functional(piece);
        continue;
      }

      runs.push({ text: piece, foreign: isForeign, words: script === foreign ? 1 : 0, quoted: SpokenLanguageRuns.quoted(piece), spoken: SpokenLanguageRuns.functional(piece) });
    }

    const parts: SpokenRun[] = [];

    for (const run of runs) {
      const own = run.foreign && SpokenLanguageRuns.phrase(foreign, run);
      const language = own ? SpokenLanguageRuns.foreignLanguage(foreign, run.text) : base;
      const last = parts[parts.length - 1];

      if (last !== undefined && last.language === language) {
        parts[parts.length - 1] = { language, text: last.text + run.text };
      } else {
        parts.push({ language, text: run.text });
      }
    }

    return parts.map((part) => ({ language: part.language, text: part.text.trim() })).filter((part) => /[\p{L}\p{N}]/u.test(part.text));
  }

  /**
   * By words, not letters: a Russian request naming a few English products has more Latin letters and is still Russian. English
   * when it has no Cyrillic words, or its English words read as English and outnumber them.
   */
  private static base(text: string): string
  {
    const words = text.split(/\s+/u);
    const cyrillic = words.filter((word) => SpokenLanguageRuns.script(word) === "cyrillic");
    const latin = words.filter((word) => SpokenLanguageRuns.script(word) === "latin");
    const english = latin.some((word) => SpokenLanguageRuns.functional(word)) && latin.length > cyrillic.length;

    return cyrillic.length === 0 || english ? "en" : SpokenText.language(cyrillic.join(" "));
  }

  /** A phrase, not a name. */
  private static phrase(script: SpokenScript, run: { readonly words: number; readonly quoted: boolean; readonly spoken: boolean }): boolean
  {
    if (script === "cyrillic") {
      return run.words >= 2 || run.quoted;
    }

    // Quotes do not tell: a Russian sentence quotes names too («Visual Studio Code»).
    return run.spoken || run.words >= SPOKEN_RUNS.phraseWords;
  }

  /** Words names never are made of, only sentences ("you", "the", "is"). */
  private static functional(word: string): boolean
  {
    return SPOKEN_RUNS.englishFunctionWords.has(word.toLowerCase().replace(/[^\p{L}']/gu, ""));
  }

  private static foreignLanguage(script: SpokenScript, text: string): string
  {
    return script === "latin" ? "en" : SpokenText.language(text);
  }

  private static script(word: string): SpokenScript
  {
    if (/\p{Script=Cyrillic}/u.test(word)) {
      return "cyrillic";
    }

    return /\p{Script=Latin}/u.test(word) ? "latin" : "none";
  }

  private static quoted(word: string): boolean
  {
    return /^[«"“„']|[»"”']$/u.test(word.replace(/[.,!?;:…]+$/u, ""));
  }
}
