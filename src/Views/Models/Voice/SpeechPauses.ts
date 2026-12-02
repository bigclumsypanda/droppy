import { SPEECH_PAUSES } from "./Config/SpeechPauseConfig";

/**
 * Hears the sentences in the order they will be spoken and remembers the phrase they belong to (a `say` line) and how
 * long it ran so far.
 */
export class SpeechPauses
{
  private readonly random: () => number;
  private line: string | null = null;
  private last = "";
  /** Characters. */
  private ran = 0;

  constructor(random: () => number = Math.random)
  {
    this.random = random;
  }

  /** The first sentence of a turn has nothing to wait for. */
  before(line: string, text: string): number
  {
    const previous = { line: this.line, text: this.last, ran: this.ran };
    const same = previous.line === line;

    this.line = line;
    this.last = text;
    this.ran = (same ? previous.ran : 0) + text.length;

    if (previous.line === null) {
      return 0;
    }

    const ending = SpeechPauses.ending(previous.text);

    if (same) {
      const base = SPEECH_PAUSES.sentence[ending === "exclaim" ? "ask" : ending];

      return base * (1 + (this.random() * 2 - 1) * SPEECH_PAUSES.sentenceJitter);
    }

    const weights = SPEECH_PAUSES.phraseWeights;
    const share = weights.length * Math.min(1, previous.ran / SPEECH_PAUSES.longPhraseChars) + weights.ending * SPEECH_PAUSES.endings[ending] + weights.chance * this.random();

    return SPEECH_PAUSES.phraseMin + (SPEECH_PAUSES.phraseMax - SPEECH_PAUSES.phraseMin) * Math.min(1, share);
  }

  reset(): void
  {
    this.line = null;
    this.last = "";
    this.ran = 0;
  }

  private static ending(text: string): keyof typeof SPEECH_PAUSES.endings
  {
    const tail = text.trimEnd();

    if (/(?:\.\.\.|…)$/u.test(tail)) {
      return "trail";
    }

    if (/[?？]$/u.test(tail)) {
      return "ask";
    }

    if (/[!！]$/u.test(tail)) {
      return "exclaim";
    }

    return /[,;:—–-]$/u.test(tail) ? "comma" : "stop";
  }
}
