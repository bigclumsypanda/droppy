import type { SpokenSentence } from "./Interfaces/SpokenSentence";

/**
 * A voice synthesizes well ahead of playback, so the caption follows the audio clock and never drops a sentence
 * before it was said.
 */
export class CaptionWindow
{
  /** The latest that has started at `clock`, else the first still to come. */
  static current(sentences: readonly SpokenSentence[], clock: number): SpokenSentence | null
  {
    const started = sentences.filter((sentence) => sentence.startsAt <= clock);

    return started.at(-1) ?? sentences[0] ?? null;
  }

  static visible(sentences: readonly SpokenSentence[], currentId: string | null): readonly SpokenSentence[]
  {
    const index = Math.max(0, sentences.findIndex((sentence) => sentence.id === currentId));

    return sentences.slice(Math.max(0, index - 1), index + 1);
  }

  static kept(sentences: readonly SpokenSentence[], clock: number, kept: number): readonly SpokenSentence[]
  {
    const over = sentences.filter((sentence) => sentence.startsAt + sentence.duration <= clock);
    const dropped = new Set(over.slice(0, Math.max(0, over.length - kept)));

    return dropped.size === 0 ? sentences : sentences.filter((sentence) => !dropped.has(sentence));
  }
}
