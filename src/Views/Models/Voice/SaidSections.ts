import { BubbleActivity } from "./BubbleActivity";
import { SECTION_MIN_WEIGHT } from "./Config/WhiteboardConfig";
import type { SaidLine } from "./Interfaces/SaidLine";
import type { SpokenSentence } from "./Interfaces/SpokenSentence";

/**
 * The one sounding now is told by the sentence on the audio clock: a live sentence names its line of a `say` call, a
 * replayed one is the section replayed.
 */
export class SaidSections
{
  /** The one chosen while it is still on the whiteboard, else the latest. */
  static picked(lines: readonly SaidLine[], chosen: string | null): SaidLine | null
  {
    return lines.find((line) => line.key === chosen) ?? lines.at(-1) ?? null;
  }

  /** A section is a line of a `say` (`<call id>#<line id>`); what is spoken and shown follows the call. */
  static callOf(key: string): string
  {
    return key.split("#")[0] ?? key;
  }

  static weight(line: SaidLine): number
  {
    return Math.max(SECTION_MIN_WEIGHT, line.text.length);
  }

  /**
   * The one under the pointer, else the nearest, so the small gaps between sections belong to their neighbours and the
   * strip never points at nothing.
   */
  static nearest(spans: readonly { readonly key: string; readonly left: number; readonly right: number }[], x: number): string | null
  {
    let nearest: string | null = null;
    let distance = Number.POSITIVE_INFINITY;

    for (const span of spans) {
      const away = Math.max(span.left - x, x - span.right, 0);

      if (away < distance) {
        nearest = span.key;
        distance = away;
      }
    }

    return nearest;
  }

  static sounding(lines: readonly SaidLine[], sound: { readonly sentences: readonly SpokenSentence[]; readonly now: number; readonly replayed: string | null }): string | null
  {
    const sentence = BubbleActivity.said(sound.sentences, sound.now);

    if (sentence === null) {
      return null;
    }

    if (sentence.source === "replay") {
      return sound.replayed;
    }

    // The line it belongs to; a sentence that does not tell is its call's first line.
    return lines.find((line) => line.key === sentence.line)?.key ?? lines.find((line) => SaidSections.callOf(line.key) === sentence.source)?.key ?? null;
  }
}
