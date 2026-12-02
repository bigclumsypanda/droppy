import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import type { SpeechPreference } from "@/Application/Preferences/Interfaces/SpeechPreference";

import type { VoiceSnapshot } from "./VoiceSnapshot";

export interface VoiceSwitchesParts
{
  readonly speech: Pick<SpeechPort, "loadRecognizer" | "unloadSpeech" | "prepareVoice">;
  readonly settings: {
    readonly current: () => SpeechPreference;
    readonly update: (patch: Partial<SpeechPreference>) => Promise<void>;
    readonly subscribe: (listener: () => void) => () => void;
  };
  readonly voice: { snapshot(): VoiceSnapshot; toggleListening(): Promise<void>; interrupt(): void };
}
