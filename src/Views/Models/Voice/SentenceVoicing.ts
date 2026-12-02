import type { SpokenPart } from "@/Application/Speech/Interfaces/SpokenPart";
import type { TimedWord } from "@/Application/Speech/Interfaces/TimedWord";
import { WordTimeline } from "@/Application/Speech/Models/WordTimeline";
import type { SpeechPlayback } from "@/Views/Lib/Audio/SpeechPlayback";

import { VOICE_CONFIG } from "./Config/VoiceConfig";
import type { SentenceVoicingOptions } from "./Interfaces/SentenceVoicingOptions";
import type { SpokenSentence } from "./Interfaces/SpokenSentence";

/**
 * A sentence that comes whole is captioned over its real length. One that comes in parts starts once its second part
 * is here (a part in hand, so a late one is not heard as a gap); its caption is paced by a guess and set right by the
 * last part, the words already said keeping their place.
 */
export class SentenceVoicing
{
  private readonly playback: SpeechPlayback;
  private readonly options: SentenceVoicingOptions;
  private startsAt: number | null = null;
  private heard = 0;
  private words: readonly TimedWord[] | null = null;
  private paced = 0;
  private held: SpokenPart | null = null;
  private guessed = false;

  constructor(playback: SpeechPlayback, options: SentenceVoicingOptions)
  {
    this.playback = playback;
    this.options = options;
  }

  get sounded(): boolean
  {
    return this.startsAt !== null;
  }

  /** Seconds, once whole; null for one that came whole at once. */
  get lengthInParts(): number | null
  {
    return this.guessed ? this.heard : null;
  }

  take(part: SpokenPart): void
  {
    const first = this.startsAt === null && this.held === null;

    if (first && !part.last && part.samples.length > 0) {
      this.held = part;

      return;
    }

    if (this.held !== null) {
      this.play(this.held);
      this.held = null;
    }

    this.play(part);

    if (part.last) {
      this.caption(this.heard);

      return;
    }

    // More is coming: the words are paced by a guess of the whole length until the last part settles it.
    if (this.heard > 0) {
      this.guessed = true;
      this.caption(Math.max(this.heard, this.options.sentence.text.length / this.options.charsPerSecond));
    }
  }

  /**
   * A run that is whole plays at once instead of waiting for the next run's synthesis; the caption keeps pacing by a
   * guess until the last run.
   */
  takeRun(part: SpokenPart, final: boolean): void
  {
    if (final || !part.last) {
      this.take(final ? part : { ...part, last: false });

      return;
    }

    if (this.held !== null) {
      this.play(this.held);
      this.held = null;
    }

    this.play(part);

    if (this.heard > 0) {
      this.guessed = true;
      this.caption(Math.max(this.heard, this.options.sentence.text.length / this.options.charsPerSecond));
    }
  }

  /** No sound came (the voice failed or had nothing to say): the caption alone, paced for reading. */
  read(): void
  {
    this.startsAt = this.playback.now();
    this.caption(this.options.sentence.text.length / VOICE_CONFIG.readingCharsPerSecond);
  }

  private play(part: SpokenPart): void
  {
    if (part.samples.length === 0) {
      return;
    }

    const scheduled = this.playback.enqueue(part.samples, part.sampleRate, this.startsAt !== null, this.options.pauseSeconds);
    this.startsAt ??= scheduled.startsAt;
    this.heard = scheduled.startsAt + scheduled.duration - this.startsAt;
  }

  /** Timed again over another length, the words already said keep their place. */
  private caption(duration: number): void
  {
    if (this.startsAt === null || (this.words !== null && duration === this.paced)) {
      return;
    }

    const { text } = this.options.sentence;
    const elapsed = this.playback.now() - this.startsAt;
    this.words = this.words === null ? WordTimeline.of(text, duration) : WordTimeline.settle(this.words, { from: this.paced, to: duration, elapsed });
    this.paced = duration;

    const sentence: SpokenSentence = { ...this.options.sentence, startsAt: this.startsAt, duration, words: this.words };
    this.options.onCaption(sentence);
  }
}
