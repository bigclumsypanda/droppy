import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import type { SpeechPreference } from "@/Application/Preferences/Interfaces/SpeechPreference";
import { MicrophoneStream } from "@/Views/Lib/Audio/MicrophoneStream";

import type { VoiceEarHooks } from "./Interfaces/VoiceEarHooks";
import { ListeningSession } from "./ListeningSession";
import { ListeningTimeout } from "./ListeningTimeout";
import { MicrophoneProblem } from "./MicrophoneProblem";

/**
 * One capture stream stays open while the user keeps the microphone on; while Droppy thinks or speaks it is guarded
 * (or muted) rather than closed, so nothing reopens between turns. Shut by hand, by the agent or by the listening
 * timeout, it is `heldShut`: hands-free does not open it again by itself.
 */
export class VoiceEar
{
  private readonly speech: SpeechPort;
  private readonly preference: () => SpeechPreference;
  private readonly hooks: VoiceEarHooks;
  private readonly microphone = new MicrophoneStream();
  private session: ListeningSession | null = null;
  private shut = false;
  private readonly timeout: ListeningTimeout;

  constructor(speech: SpeechPort, preference: () => SpeechPreference, hooks: VoiceEarHooks)
  {
    this.speech = speech;
    this.preference = preference;
    this.hooks = hooks;
    this.timeout = new ListeningTimeout(() => this.preference().listenTimeoutMinutes, () => void this.stop(true));
  }

  get open(): boolean
  {
    return this.session !== null;
  }

  /** Shut on purpose: stays shut until the user opens it. */
  get heldShut(): boolean
  {
    return this.shut;
  }

  /** 0..1. */
  level(): number
  {
    return this.session?.level() ?? 0;
  }

  follow(busy: boolean): void
  {
    this.timeout.follow(busy);
    this.session?.setMode(this.mode(busy));
  }

  async start(busy: boolean): Promise<void>
  {
    // Voice input switched off: no microphone, and no recognizer loaded for it.
    if (this.session !== null || !this.preference().listeningOn) {
      return;
    }

    this.shut = false;
    const session = new ListeningSession(this.speech, this.microphone);
    this.session = session;
    this.timeout.start(() => session.heardAt);
    this.hooks.opened();

    try {
      const { recognizerId, recognitionLanguage } = this.preference();

      session.setCandidate(this.hooks.candidate);
      await session.start({ recognizerId, language: recognitionLanguage }, this.hooks.heard, this.hooks.utterance);

      // It may have been closed while it was opening.
      if (this.session === session) {
        session.setMode(this.mode(busy));
      }
    } catch (error) {
      if (this.session === session) {
        this.session = null;
        this.timeout.stop();
        this.hooks.closed(MicrophoneProblem.of(error));
      }
    }
  }

  /** A phrase still being said is handed over unless `discard` (the user asked not to be listened to). */
  async stop(discard = false): Promise<void>
  {
    const session = this.session;

    this.shut = true;
    this.session = null;
    this.timeout.stop();

    if (session === null) {
      return;
    }

    this.hooks.closed(null);
    await session.stop(discard);
  }

  dispose(): void
  {
    this.timeout.stop();
    void this.session?.stop(true);
    this.session = null;
  }

  private mode(busy: boolean): "open" | "guarded" | "muted"
  {
    if (!busy) {
      return "open";
    }

    return this.preference().bargeIn ? "guarded" : "muted";
  }
}
