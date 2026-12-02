import type { ComputerSoundPort } from "@/Application/Ports/Interfaces/ComputerSoundPort";
import type { ComputerSoundEvent } from "@/Application/Speech/Interfaces/ComputerSoundEvent";

import { OBSERVER_CONFIG } from "../Config/ObserverConfig";
import type { ObserverHearing } from "../Interfaces/ObserverHearing";
import { ObserverSoundBatcher } from "./ObserverSoundBatcher";

/**
 * A native session beside the microphone's (whether or not the microphone is on). Where the system cannot leave Droppy's
 * own voice out, a phrase that began while Droppy spoke (or a moment after) is dropped whole, however late it is
 * recognized, so Droppy does not hear itself as the computer.
 */
export class ObserverSound
{
  private readonly port: ComputerSoundPort;
  private readonly droppySpeaking: () => boolean;
  private readonly now: () => number;
  private readonly batcher: ObserverSoundBatcher;
  private session: number | null = null;
  private ownVoiceExcluded = false;
  private droppyLastSpoke = 0;
  /** Whether the phrase heard now began while Droppy spoke: then it is Droppy's own voice. */
  private speaking = false;
  private phraseIsDroppy = false;
  private endedWith: string | null = null;
  private stopped = false;

  private constructor(parts: { readonly port: ComputerSoundPort; readonly droppySpeaking: () => boolean; readonly now: () => number; readonly everyMs?: (() => number) | undefined })
  {
    this.port = parts.port;
    this.droppySpeaking = parts.droppySpeaking;
    this.now = parts.now;
    this.batcher = parts.everyMs === undefined ? new ObserverSoundBatcher(parts.now()) : new ObserverSoundBatcher(parts.now(), { everyMs: parts.everyMs, graceMs: OBSERVER_CONFIG.soundGraceMs });
  }

  /** Answers why it cannot, where it cannot. */
  static async open(hearing: ObserverHearing | null): Promise<ObserverSound | string>
  {
    const recognizer = hearing?.recognizer();

    if (hearing === null || recognizer === undefined) {
      return "this copy of Droppy cannot hear the computer's sound";
    }

    // Voice input switched off is the microphone, not the computer's sound: the recognizer is loaded for this.
    if (recognizer.id === "") {
      return "no speech recognizer is chosen; the user can choose one in Settings → Listening";
    }

    try {
      return await ObserverSound.start({ port: hearing.port, recognizer, droppySpeaking: hearing.droppySpeaking, everyMs: hearing.everyMs });
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  }

  /** Rejects where the sound cannot be heard. */
  static async start(parts: {
    readonly port: ComputerSoundPort;
    readonly recognizer: { readonly id: string; readonly language: string };
    readonly droppySpeaking: () => boolean;
    readonly now?: () => number;
    readonly everyMs?: (() => number) | undefined;
  }): Promise<ObserverSound>
  {
    const sound = new ObserverSound({ port: parts.port, droppySpeaking: parts.droppySpeaking, now: parts.now ?? Date.now, everyMs: parts.everyMs });
    const started = await parts.port.startComputerSound({ recognizerId: parts.recognizer.id, language: parts.recognizer.language }, (event) => sound.hear(event));

    sound.session = started.session;
    sound.ownVoiceExcluded = started.ownVoiceExcluded;

    // Stopped while it started: the late session goes too.
    if (sound.stopped) {
      void parts.port.stopComputerSound(started.session).catch(() => undefined);
    }

    return sound;
  }

  get ended(): string | null
  {
    return this.endedWith;
  }

  /** A phrase running past its grace is cut first; null otherwise. */
  async due(): Promise<{ readonly text: string; readonly seconds: number } | null>
  {
    this.noteDroppy();

    const decision = this.batcher.decide(this.now());

    if (decision === "wait") {
      return null;
    }

    if (decision === "cut" && this.session !== null) {
      const text = await this.port.cutComputerSound(this.session).catch(() => "");

      this.batcher.cutDone(this.ownVoice() ? "" : text);
    }

    return this.batcher.take(this.now());
  }

  stop(): void
  {
    this.stopped = true;

    if (this.session !== null) {
      void this.port.stopComputerSound(this.session).catch(() => undefined);
      this.session = null;
    }
  }

  private hear(event: ComputerSoundEvent): void
  {
    if (event.ended !== null) {
      this.endedWith = event.ended;
      // The capture still runs on the native side: stop it too.
      this.stop();

      return;
    }

    this.noteDroppy();

    if (event.speaking && !this.speaking) {
      this.phraseIsDroppy = this.droppyHeard();
    }

    // A phrase is recognized once it ended: it belongs to whoever was heard when it began.
    this.batcher.heard(this.ownVoice() ? [] : event.finals, event.speaking);
    this.speaking = event.speaking;
  }

  /** The system did not leave Droppy's own voice out. */
  private ownVoice(): boolean
  {
    return !this.ownVoiceExcluded && (this.droppyHeard() || this.phraseIsDroppy);
  }

  private droppyHeard(): boolean
  {
    return this.now() - this.droppyLastSpoke < OBSERVER_CONFIG.ownVoiceTailMs;
  }

  private noteDroppy(): void
  {
    if (this.droppySpeaking()) {
      this.droppyLastSpoke = this.now();
    }
  }
}
