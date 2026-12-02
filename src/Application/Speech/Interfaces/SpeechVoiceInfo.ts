import type { SpeechVoiceGender } from "../Types/SpeechVoiceGender";

export interface SpeechVoiceInfo
{
  /** Model and voice in it (`supertonic-3:4`). */
  readonly id: string;
  /** In its model (`F1`, `M3`). */
  readonly name: string;
  readonly gender: SpeechVoiceGender;
}
