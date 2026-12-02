import { CaptionWindow } from "./CaptionWindow";
import { OPEN_CUES, SILENT_SPEECH, VOICE_CONFIG } from "./Config/VoiceConfig";
import type { SpokenSentence } from "./Interfaces/SpokenSentence";
import type { VoiceSnapshot } from "./Interfaces/VoiceSnapshot";

export class VoiceSnapshotStore
{
  private state: VoiceSnapshot = { phase: "idle", listening: false, heard: SILENT_SPEECH, sentences: [], cues: OPEN_CUES, error: null };
  private readonly listeners = new Set<() => void>();

  get current(): VoiceSnapshot
  {
    return this.state;
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }

  update(patch: Partial<VoiceSnapshot>): void
  {
    this.state = { ...this.state, ...patch };

    for (const listener of [...this.listeners]) {
      listener();
    }
  }

  /**
   * The oldest captions already over at `clock` (the audio clock) drop out; one still to be heard stays however many are
   * queued. A sentence generated in parts comes again with its real length and takes its own place.
   */
  say(sentence: SpokenSentence, clock: number): void
  {
    const known = this.state.sentences.some((candidate) => candidate.id === sentence.id);
    const sentences = known ? this.state.sentences.map((candidate) => candidate.id === sentence.id ? sentence : candidate) : [...this.state.sentences, sentence];

    this.update({ sentences: CaptionWindow.kept(sentences, clock, VOICE_CONFIG.keptSentences), phase: "speaking" });
  }

  /** The captions keep the words that had begun to sound and lose the rest, so nothing never said appears. */
  cut(clock: number): void
  {
    const sentences = this.state.sentences.flatMap((sentence) => {
      const words = sentence.words.filter((word) => sentence.startsAt + word.start <= clock);

      return words.length === 0 ? [] : [{ ...sentence, words, text: words.map((word) => word.text).join(" ") }];
    });

    this.update({ sentences });
  }
}
