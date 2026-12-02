import type { SpeechPreference } from "@/Application/Preferences/Interfaces/SpeechPreference";
import type { HeardAudioRelay } from "@/Application/Speech/Models/HeardAudioRelay";

import { VOICE_CONFIG } from "./Config/VoiceConfig";
import type { Utterance } from "./Interfaces/Utterance";

/** With the "send my voice" experiment on, the recording goes with the transcript; otherwise only the text. */
export class UtteranceOutbox
{
  private readonly heardAudio: HeardAudioRelay;
  private readonly preference: () => SpeechPreference;
  private send: (utterance: Utterance) => void = () => undefined;

  constructor(heardAudio: HeardAudioRelay, preference: () => SpeechPreference)
  {
    this.heardAudio = heardAudio;
    this.preference = preference;
  }

  /** Null drops them. */
  connect(send: ((utterance: Utterance) => void) | null): void
  {
    this.send = send ?? (() => undefined);
  }

  deliver(utterance: Utterance): void
  {
    if (this.preference().sendAudioToModel) {
      this.heardAudio.offer(utterance.text, utterance.audio, VOICE_CONFIG.sampleRate);
    } else {
      this.heardAudio.clear();
    }

    this.send(utterance);
  }

  /** No recording goes with it. */
  deliverText(text: string): void
  {
    this.heardAudio.clear();
    this.send({ text, audio: new Float32Array(0) });
  }
}
