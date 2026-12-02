import type { VoiceSwitchesParts } from "./Interfaces/VoiceSwitchesParts";
import type { VoiceSwitch } from "./Types/VoiceSwitch";
import type { VoiceSwitchState } from "./Types/VoiceSwitchState";

/**
 * Off, the microphone (or Droppy's voice) stops and its models leave memory, the GPU's too; on, they load again
 * at once, so the first words do not wait.
 */
export class VoiceSwitches
{
  private readonly parts: VoiceSwitchesParts;
  private readonly turning = new Map<VoiceSwitch, "starting" | "stopping">();
  private readonly listeners = new Set<() => void>();

  constructor(parts: VoiceSwitchesParts)
  {
    this.parts = parts;
  }

  state(which: VoiceSwitch): VoiceSwitchState
  {
    const turning = this.turning.get(which);

    if (turning !== undefined) {
      return turning;
    }

    return this.isOn(which) ? "on" : "off";
  }

  /** A switch is what the settings say once it has turned. */
  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);
    const unsubscribe = this.parts.settings.subscribe(listener);

    return () => {
      this.listeners.delete(listener);
      unsubscribe();
    };
  }

  /** Nothing while it is turning. */
  async toggle(which: VoiceSwitch): Promise<void>
  {
    if (this.turning.has(which)) {
      return;
    }

    const on = !this.isOn(which);

    this.turn(which, on ? "starting" : "stopping");

    try {
      await (on ? this.start(which) : this.stop(which));
    } finally {
      this.turn(which, null);
    }
  }

  private async start(which: VoiceSwitch): Promise<void>
  {
    const { settings, speech } = this.parts;

    if (which === "listening") {
      await settings.update({ listeningOn: true });
      await speech.loadRecognizer(settings.current().recognizerId, settings.current().recognitionLanguage);

      return;
    }

    await settings.update({ speakingOn: true });
    await speech.prepareVoice(settings.current().voiceId);
  }

  private async stop(which: VoiceSwitch): Promise<void>
  {
    const { settings, speech, voice } = this.parts;

    if (which === "listening") {
      if (voice.snapshot().listening) {
        await voice.toggleListening();
      }

      await settings.update({ listeningOn: false });
      await speech.unloadSpeech("recognizer");

      return;
    }

    if (voice.snapshot().phase === "speaking") {
      voice.interrupt();
    }

    await settings.update({ speakingOn: false });
    await speech.unloadSpeech("voice");
  }

  private isOn(which: VoiceSwitch): boolean
  {
    const current = this.parts.settings.current();

    return which === "listening" ? current.listeningOn : current.speakingOn;
  }

  private turn(which: VoiceSwitch, state: "starting" | "stopping" | null): void
  {
    if (state === null) {
      this.turning.delete(which);
    } else {
      this.turning.set(which, state);
    }

    for (const listener of [...this.listeners]) {
      listener();
    }
  }
}
