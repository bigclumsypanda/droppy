import { COMPANION_FEELING } from "./Config/CompanionExpressionConfig";
import { BARGE_IN } from "./Config/TurnTakingConfig";
import type { SpokenSentence } from "./Interfaces/SpokenSentence";

/** Each word timed on the audio clock: to tell its own echo from the user, and how much was heard when cut off. */
export class SpokenLog
{
  private readonly sentences = new Map<string, SpokenSentence>();

  begin(): void
  {
    this.sentences.clear();
  }

  /** Or timed again once its real length is known. */
  add(sentence: SpokenSentence): void
  {
    this.sentences.set(sentence.id, sentence);
  }

  text(): string
  {
    return [...this.sentences.values()].map((sentence) => sentence.text).join(" ");
  }

  /** Or just heard (its feeling stays on the face a moment); null in silence. */
  sounding(clock: number): SpokenSentence | null
  {
    const begun = [...this.sentences.values()].filter((sentence) => sentence.startsAt <= clock);
    const latest = begun.at(-1);

    return latest !== undefined && clock <= latest.startsAt + latest.duration + COMPANION_FEELING.linger ? latest : null;
  }

  heard(clock: number): string
  {
    const words = [...this.sentences.values()].flatMap((sentence) => sentence.words.filter((word) => sentence.startsAt + word.start <= clock).map((word) => word.text.trim()));
    const text = words.filter((word) => word.length > 0).join(" ");

    return text.length > BARGE_IN.heardChars ? `…${text.slice(-BARGE_IN.heardChars)}` : text;
  }
}
