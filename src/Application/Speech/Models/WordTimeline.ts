import type { TimedWord } from "../Interfaces/TimedWord";

/**
 * Local voices give no word timings: each word gets time in proportion to its letters, punctuation adds a short pause,
 * and the first word starts after the voice's lead-in.
 */
export class WordTimeline
{
  /** In letters. */
  private static readonly PAUSE_WEIGHT = 3;

  /** As a share of the sentence. */
  private static readonly LEAD_IN = 0.04;

  static of(sentence: string, duration: number): readonly TimedWord[]
  {
    const words = sentence.split(/\s+/u).filter((word) => word.length > 0);

    if (words.length === 0 || duration <= 0) {
      return words.map((text) => ({ text, start: 0 }));
    }

    const weights = words.map((word) => word.replace(/[^\p{L}\p{N}]/gu, "").length + 1 + (/[,.;:!?…—]$/u.test(word) ? WordTimeline.PAUSE_WEIGHT : 0));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    const lead = duration * WordTimeline.LEAD_IN;
    const span = duration - lead;
    let elapsed = 0;

    return words.map((text, index) => {
      const start = lead + span * (elapsed / total);
      elapsed += weights[index] ?? 0;

      return { text, start };
    });
  }

  /**
   * The sentence's real length differs from the guess (`from` seconds, now `to`). A word already reached keeps its time,
   * so nothing shown goes dark again; the rest spread over what is left.
   */
  static settle(words: readonly TimedWord[], lengths: { readonly from: number; readonly to: number; readonly elapsed: number }): readonly TimedWord[]
  {
    const { from, to, elapsed } = lengths;
    const left = Math.max(0, to - elapsed);
    const guessed = from - elapsed;

    return words.map((word) => {
      if (word.start <= elapsed) {
        return word;
      }

      // Past the guessed end there is nothing to scale by: the rest comes at once.
      const share = guessed > 0 ? Math.min(1, (word.start - elapsed) / guessed) : 0;

      return { text: word.text, start: elapsed + left * share };
    });
  }
}
