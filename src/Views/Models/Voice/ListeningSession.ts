import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import type { MicrophoneStream } from "@/Views/Lib/Audio/MicrophoneStream";
import { VOICE_CONFIG } from "./Config/VoiceConfig";
import type { HeardSpeech } from "./Interfaces/HeardSpeech";
import type { Utterance } from "./Interfaces/Utterance";
import type { ListeningMode } from "./Types/ListeningMode";

/**
 * Chunks go to the recognizer one request at a time (those arriving meanwhile go together next), so slow partial
 * decodes never pile up.
 *
 * `guarded` (Droppy thinks or speaks): what is heard is shown to nobody and only weighed as an interruption
 * (`onCandidate`); kept, it grows into the user's utterance once `open` again; dropped, it is forgotten. `muted`: the
 * microphone is not heard at all.
 */
export class ListeningSession
{
  private readonly speech: SpeechPort;
  private readonly microphone: MicrophoneStream;
  private session: number | null = null;
  private waiting: Float32Array[] = [];
  private inFlight = false;
  private heard: HeardSpeech = { finals: [], partial: "", speaking: false };
  private audio: Float32Array[] = [];
  private audioLength = 0;
  private silenceTimer: ReturnType<typeof setTimeout> | null = null;
  /** `Date.now()`: the user's silence counts from there. */
  private voiceHeardAt = 0;
  /** `Date.now()`; unlike `voiceHeardAt`, never forgotten. */
  private lastVoiceAt = Date.now();
  private mode: ListeningMode = "open";
  private closed = false;

  constructor(speech: SpeechPort, microphone: MicrophoneStream)
  {
    this.speech = speech;
    this.microphone = microphone;
  }

  async start(recognizer: { readonly recognizerId: string; readonly language: string }, onHeard: (heard: HeardSpeech) => void, onUtterance: (utterance: Utterance) => void): Promise<void>
  {
    this.session = await this.speech.startListening(recognizer.recognizerId, recognizer.language);
    this.onHeard = onHeard;
    this.onUtterance = onUtterance;
    await this.microphone.open((chunk) => this.take(chunk));
  }

  /** Back to `open`, what was kept while guarded is the start of the user's utterance. */
  setMode(mode: ListeningMode): void
  {
    if (mode === this.mode) {
      return;
    }

    const wasGuarded = this.mode === "guarded";
    this.mode = mode;

    if (mode === "muted") {
      this.waiting = [];
      this.forget();

      return;
    }

    if (mode === "open" && wasGuarded) {
      this.onHeard(this.heard);
      this.awaitSilence();
    }
  }

  /** False drops it (it was not the user cutting in). */
  setCandidate(onCandidate: (heard: HeardSpeech) => boolean): void
  {
    this.onCandidate = onCandidate;
  }

  /** A phrase still being said is recognized and handed over, unless `discard`. */
  async stop(discard = false): Promise<void>
  {
    if (this.closed) {
      return;
    }

    this.closed = true;
    this.microphone.close();
    this.clearSilence();

    const session = this.session;
    this.session = null;

    if (session !== null) {
      const rest = await this.speech.stopListening(session).catch(() => []);
      this.heard = { finals: [...this.heard.finals, ...rest], partial: "", speaking: false };
    }

    if (discard || this.mode !== "open") {
      this.forget();

      return;
    }

    this.handOver();
  }

  /** `Date.now()`. */
  get heardAt(): number
  {
    return this.lastVoiceAt;
  }

  level(): number
  {
    return this.mode === "muted" ? 0 : this.microphone.level();
  }

  private onHeard: (heard: HeardSpeech) => void = () => undefined;
  private onUtterance: (utterance: Utterance) => void = () => undefined;
  private onCandidate: (heard: HeardSpeech) => boolean = () => true;

  private take(chunk: Float32Array): void
  {
    if (this.mode === "muted" || this.closed) {
      return;
    }

    this.waiting.push(chunk);
    this.keepAudio(chunk);
    void this.pump();
  }

  private async pump(): Promise<void>
  {
    if (this.inFlight || this.session === null || this.waiting.length === 0) {
      return;
    }

    const batch = ListeningSession.join(this.waiting);
    this.waiting = [];
    this.inFlight = true;

    try {
      const update = await this.speech.feedListening(this.session, batch);

      if (update.speaking) {
        this.voiceHeardAt = Date.now();
        this.lastVoiceAt = this.voiceHeardAt;
      }

      const finals = [...this.heard.finals, ...update.finals];
      const partial = update.finals.length > 0 && !update.speaking ? "" : update.partial ?? this.heard.partial;

      this.heard = { finals, partial: update.speaking ? partial : "", speaking: update.speaking };
      this.weigh();

      if (this.mode === "open") {
        this.onHeard(this.heard);
        this.awaitSilence();
      }
    } catch (error) {
      console.warn("[droppy] recognition failed for a chunk", error);
    } finally {
      this.inFlight = false;
    }

    void this.pump();
  }

  /**
   * The weigher may open the session (the user cut in); still guarded after it, Droppy's own voice and a phrase that
   * ended without becoming an interruption are forgotten.
   */
  private weigh(): void
  {
    if (this.mode !== "guarded" || (this.heard.finals.length === 0 && this.heard.partial.length === 0)) {
      return;
    }

    const kept = this.onCandidate(this.heard);
    const ended = !this.heard.speaking && this.heard.finals.length > 0;

    if (this.mode === "guarded" && (!kept || ended)) {
      this.forget();
    }
  }

  private awaitSilence(): void
  {
    if (this.heard.speaking) {
      this.clearSilence();

      return;
    }

    if (this.heard.finals.length > 0 && this.silenceTimer === null) {
      // The words took a while to be recognized since the voice was last heard: only what is left of the end-of-turn
      // silence is waited for (the detector still hears speech for a moment after the last word, so it is never less).
      const quiet = this.voiceHeardAt > 0 ? Date.now() - this.voiceHeardAt : 0;

      this.silenceTimer = setTimeout(() => this.handOver(), Math.max(0, VOICE_CONFIG.endOfTurnSilenceMs - quiet));
    }
  }

  private handOver(): void
  {
    const text = this.heard.finals.join(" ").replace(/\s+/gu, " ").trim();
    const audio = ListeningSession.join(this.audio);

    this.forget();

    if (text.length > 0) {
      this.onUtterance({ text, audio });
    }

    this.onHeard(this.heard);
  }

  private forget(): void
  {
    this.clearSilence();
    this.heard = { finals: [], partial: "", speaking: false };
    this.voiceHeardAt = 0;
    this.audio = [];
    this.audioLength = 0;
  }

  private keepAudio(chunk: Float32Array): void
  {
    this.audio.push(chunk);
    this.audioLength += chunk.length;

    while (this.audioLength > VOICE_CONFIG.maxAudioSamples && this.audio.length > 1) {
      this.audioLength -= this.audio.shift()!.length;
    }
  }

  private clearSilence(): void
  {
    if (this.silenceTimer !== null) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
  }

  private static join(chunks: readonly Float32Array[]): Float32Array
  {
    const joined = new Float32Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
    let offset = 0;

    for (const chunk of chunks) {
      joined.set(chunk, offset);
      offset += chunk.length;
    }

    return joined;
  }
}
