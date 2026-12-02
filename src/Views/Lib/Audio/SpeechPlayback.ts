import type { VoiceEffectChoice } from "@/Application/Preferences/Interfaces/VoiceEffectChoice";
import type { VoiceEffect } from "@/Application/Preferences/Types/VoiceEffect";

import { AudioDevices } from "./AudioDevices";
import { SPEECH_PLAYBACK } from "./Config/SpeechPlaybackConfig";
import { VoiceEffectSlot } from "./Effects/VoiceEffectSlot";
import type { ScheduledSpeech } from "./Interfaces/ScheduledSpeech";
import { LoudnessLeveler } from "./LoudnessLeveler";
import { VoiceDuck } from "./VoiceDuck";

/**
 * The context's clock is the one clock captions follow, so text and voice cannot drift apart. Speech after silence
 * starts behind an inaudible noise bed that opens the output first, and counts as heard only once its end has left the
 * speaker (`onIdle`).
 */
export class SpeechPlayback
{
  private context: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private gain: GainNode | null = null;
  private readonly duck = new VoiceDuck();
  private effects: VoiceEffectSlot | null = null;
  private effect: VoiceEffectChoice = { id: "none", strength: 0 };
  private volume = 1;
  private levels: Uint8Array<ArrayBuffer> | null = null;
  private readonly playing = new Set<AudioBufferSourceNode>();
  private readonly leveler = new LoudnessLeveler();
  private end = 0;
  private readonly idleListeners = new Set<() => void>();
  private idleTimer: ReturnType<typeof setTimeout> | null = null;

  /**
   * Answers when it will be heard. Starts `pause` seconds after the sentence before (only a breath while `backlogSeconds`
   * are still to be heard), at once when that one has long ended; a `joined` part follows its sentence with no gap.
   */
  enqueue(samples: Float32Array, sampleRate: number, joined = false, pause: number = SPEECH_PLAYBACK.gapSeconds): ScheduledSpeech
  {
    const context = this.ensureContext();
    this.wake(context);
    const buffer = context.createBuffer(1, Math.max(1, samples.length), sampleRate);
    // One sentence as loud as the next: the leveler copies what it changes, and the buffer copies what it is given.
    buffer.copyToChannel(new Float32Array(this.leveler.level(samples, sampleRate, joined)), 0);

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.analyser!);

    const startsAt = joined ? Math.max(context.currentTime + SPEECH_PLAYBACK.lateStartSeconds, this.end) : Math.max(context.currentTime + this.lead(context), this.end + this.pause(context, pause));
    source.start(startsAt);
    this.end = startsAt + buffer.duration;
    this.playing.add(source);
    this.cancelIdle();

    source.addEventListener("ended", () => {
      // A source that was stopped is no longer among the playing ones: nothing was heard to its end.
      if (this.playing.delete(source) && this.playing.size === 0) {
        this.idleSoon(context);
      }
    });

    return { startsAt, duration: buffer.duration };
  }

  private pause(context: AudioContext, asked: number): number
  {
    return this.end - context.currentTime > SPEECH_PLAYBACK.backlogSeconds ? Math.min(asked, SPEECH_PLAYBACK.gapSeconds) : asked;
  }

  /** 0..1, at once, also for the sentence playing now. */
  setVolume(volume: number): void
  {
    this.volume = Math.max(0, Math.min(1, volume));

    if (this.context !== null && this.gain !== null) {
      this.gain.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.02);
    }
  }

  /** At once, fading over from the one before; the pitch of `deep` and `chipmunk` is the synthesizer's. */
  setEffect(id: VoiceEffect, strength: number): void
  {
    this.effect = { id, strength };
    this.effects?.set(id, strength);
  }

  /** The voice goes on either way. */
  lower(on: boolean): void
  {
    this.duck.set(on);
  }

  /** Seconds; 0 before anything played. */
  now(): number
  {
    return this.context?.currentTime ?? 0;
  }

  get busy(): boolean
  {
    return this.playing.size > 0 || this.idleTimer !== null;
  }

  /** 0..1. */
  level(): number
  {
    if (this.analyser === null || this.levels === null || this.playing.size === 0) {
      return 0;
    }

    this.analyser.getByteTimeDomainData(this.levels);
    let sum = 0;

    for (const value of this.levels) {
      const centered = (value - 128) / 128;
      sum += centered * centered;
    }

    return Math.min(1, Math.sqrt(sum / this.levels.length) * 4);
  }

  stop(): void
  {
    for (const source of [...this.playing]) {
      try {
        source.stop();
      } catch {
        // Already ended.
      }
    }

    this.playing.clear();
    this.effects?.cut();
    this.cancelIdle();
    this.end = 0;
  }

  /** Once the last queued sentence's end has left the speaker. */
  onIdle(listener: () => void): () => void
  {
    this.idleListeners.add(listener);

    return () => this.idleListeners.delete(listener);
  }

  /** Browsers start an AudioContext suspended until a gesture; call from one. */
  async unlock(): Promise<void>
  {
    const context = this.ensureContext();

    if (context.state === "suspended") {
      await context.resume();
    }
  }

  dispose(): void
  {
    this.stop();
    this.cancelIdle();

    if (this.context !== null) {
      AudioDevices.detach(this.context);
    }

    void this.context?.close();
    this.context = null;
    this.analyser = null;
    this.effects = null;
    this.gain = null;
  }

  private lead(context: AudioContext): number
  {
    if (this.playing.size > 0 || this.idleTimer !== null) {
      return SPEECH_PLAYBACK.startSeconds;
    }

    const bed = context.createBuffer(1, Math.ceil(context.sampleRate * SPEECH_PLAYBACK.wakeSeconds), context.sampleRate);
    const samples = bed.getChannelData(0);

    for (let index = 0; index < samples.length; index += 1) {
      samples[index] = (Math.random() * 2 - 1) * SPEECH_PLAYBACK.wakeLevel;
    }

    // Straight to the output: the orb and the volume follow the voice, not the bed.
    const source = context.createBufferSource();
    source.buffer = bed;
    source.connect(context.destination);
    source.start();

    return SPEECH_PLAYBACK.wakeSeconds;
  }

  private idleSoon(context: AudioContext): void
  {
    this.cancelIdle();
    // An echo or a hall still sounds after the last sample: a microphone opened under it would hear it.
    const latency = (Number.isFinite(context.outputLatency) ? context.outputLatency : 0) + context.baseLatency + (this.effects?.tailSeconds ?? 0);

    this.idleTimer = setTimeout(() => {
      this.idleTimer = null;

      if (this.playing.size > 0) {
        return;
      }

      for (const listener of [...this.idleListeners]) {
        listener();
      }
    }, (latency + SPEECH_PLAYBACK.tailSeconds) * 1000);
  }

  private cancelIdle(): void
  {
    if (this.idleTimer !== null) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }

  /**
   * WebKit (macOS) keeps every context suspended until resumed, and suspends it again when the system's audio changes
   * hands (a microphone opening); a suspended context plays nothing and its clock, which captions follow, stands.
   */
  private wake(context: AudioContext): void
  {
    if (context.state !== "running" && context.state !== "closed") {
      void context.resume().catch(() => undefined);
    }
  }

  private ensureContext(): AudioContext
  {
    if (this.context === null) {
      const context = new AudioContext();
      this.context = context;

      // Speech queued while the system held the context still is heard as soon as it lets go.
      context.addEventListener("statechange", () => {
        if (this.playing.size > 0) {
          this.wake(context);
        }
      });

      AudioDevices.attach(this.context);
      this.analyser = this.context.createAnalyser();
      this.analyser.fftSize = 512;
      // The orb follows the voice as synthesized; the effect and the volume apply after it.
      this.gain = this.context.createGain();
      this.gain.gain.value = this.volume;
      this.effects = new VoiceEffectSlot(this.context);
      this.effects.set(this.effect.id, this.effect.strength);
      this.analyser.connect(this.effects.input);
      this.duck.insert(this.context, this.effects.output, this.gain);
      this.gain.connect(this.context.destination);
      this.levels = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));
    }

    return this.context;
  }
}
