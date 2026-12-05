import type { DroppyAgentEvent } from "@/Application/Agents/Types/DroppyAgentEvent";
import type { SayEmotion } from "@/Application/Agents/Types/SayEmotion";
import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import type { SpeechPreference } from "@/Application/Preferences/Interfaces/SpeechPreference";
import { VoiceEffectPitch } from "@/Application/Preferences/Models/VoiceEffectPitch";
import type { VoiceEffect } from "@/Application/Preferences/Types/VoiceEffect";
import { SpeechPlayback } from "@/Views/Lib/Audio/SpeechPlayback";

import { AgentSpeaker } from "./AgentSpeaker";
import type { AgentVoiceHooks } from "./Interfaces/AgentVoiceHooks";
import type { SaidLine } from "./Interfaces/SaidLine";
import { SilentFeeling } from "./SilentFeeling";
import { SpeechCues } from "./SpeechCues";
import { SpokenLog } from "./SpokenLog";
import { VoiceQuiet } from "./VoiceQuiet";

export class AgentVoice
{
  private readonly speech: SpeechPort;
  private readonly preference: () => SpeechPreference;
  private readonly playback = new SpeechPlayback();
  private readonly silent = new SilentFeeling();
  private readonly speaker: AgentSpeaker;
  private readonly spoken = new SpokenLog();
  private readonly cues: SpeechCues;
  private readonly quiet = new VoiceQuiet();

  constructor(speech: SpeechPort, preference: () => SpeechPreference, hooks: AgentVoiceHooks)
  {
    this.speech = speech;
    this.preference = preference;
    this.cues = new SpeechCues(hooks.cues);

    this.speaker = new AgentSpeaker(this.playback, {
      // Voice output off: nothing is synthesized, and the sentence is shown at reading pace instead.
      speak: (request, onPart) => (this.preference().speakingOn ? this.speech.speak(request, onPart) : Promise.resolve()),
      stop: () => this.speech.stopSpeaking(),
      voice: () => this.preference().voiceId,
      speed: () => this.preference().speed,
      pitch: () => VoiceEffectPitch.of(this.preference().effect, this.preference().effectStrength),
    }, (sentence) => {
      this.spoken.add(sentence);
      // Its end on the wall clock, from the audio clock's now: a caption shown with the voice off ends too.
      this.quiet.shown(sentence.id, Date.now() + (sentence.startsAt + sentence.duration - this.playback.now()) * 1000);
      this.cues.queue(sentence.source, (sentence.startsAt - this.playback.now()) * 1000);
      hooks.said(sentence, this.playback.now());
    });

    this.playback.onIdle(hooks.idle);
  }

  get busy(): boolean
  {
    return this.playback.busy || this.speaker.busy;
  }

  /** Wall clock, ms: its last word heard or, with the voice off, its last caption shown; now while it still speaks. */
  quietSince(): number
  {
    return this.quiet.since(Date.now(), this.busy);
  }

  get sounding(): boolean
  {
    return this.playback.busy;
  }

  level(): number
  {
    return this.playback.level();
  }

  /** Audio time, in seconds. */
  now(): number
  {
    return this.playback.now();
  }

  mood(): SayEmotion
  {
    const sentence = this.spoken.sounding(this.playback.now());

    return sentence?.emotion ?? this.silent.current() ?? "neutral";
  }

  text(): string
  {
    return this.spoken.text();
  }

  /** A model on the GPU takes seconds to load and takes the place of another one there. */
  prepare(): void
  {
    if (!this.preference().speakingOn) {
      return;
    }

    void this.speech.prepareVoice(this.preference().voiceId).catch(() => undefined);
  }

  begin(): void
  {
    this.speaker.stop();
    this.speaker.reset();
    this.quiet.cut(Date.now());
    this.spoken.begin();
    this.prepare();
    this.cues.begin();
  }

  handle(event: DroppyAgentEvent): void
  {
    this.silent.hear(event);
    this.speaker.handle(event);
  }

  /** The whiteboard opens with the last sentences unless another turn has begun (`over`). */
  async end(over: () => boolean): Promise<void>
  {
    this.speaker.finish();
    await this.speaker.drained();

    if (over()) {
      this.cues.end();
    }
  }

  replay(line: Pick<SaidLine, "spoken" | "emotion" | "language">): Promise<void>
  {
    this.speaker.stop();
    this.spoken.begin();
    this.speaker.speakText(line.spoken, line);

    return this.speaker.drained();
  }

  duck(on: boolean): void
  {
    this.playback.lower(on);
  }

  /** Answers what had been heard. */
  cut(): string
  {
    const heard = this.spoken.heard(this.playback.now());

    this.quiet.cut(Date.now());
    this.speaker.interrupt();
    this.cues.release();

    return heard;
  }

  silence(): void
  {
    this.quiet.cut(Date.now());
    this.speaker.stop();
    this.cues.release();
    this.spoken.begin();
  }

  /** 0..1; applies to the sentence playing now too. */
  setVolume(volume: number): void
  {
    this.playback.setVolume(volume);
  }

  /** At once, also for the sentence playing now; a lowered or raised voice from the next sentence. */
  setEffect(effect: VoiceEffect, strength: number): void
  {
    this.playback.setEffect(effect, strength);
  }

  /** Browsers keep audio suspended until a gesture. */
  unlock(): Promise<void>
  {
    return this.playback.unlock().catch(() => undefined);
  }

  dispose(): void
  {
    this.playback.dispose();
  }
}
