import type { SpeechModelKind } from "../Types/SpeechModelKind";
import type { SpeechRuntimeInfo } from "./SpeechRuntimeInfo";
import type { SpeechVoiceInfo } from "./SpeechVoiceInfo";

export interface SpeechModelInfo
{
  readonly id: string;
  readonly kind: SpeechModelKind;
  readonly title: string;
  /** Empty for the voice activity detector. */
  readonly languages: readonly string[];
  readonly sizeMb: number;
  readonly installed: boolean;
  /** A recognizer can be told which of `languages` to expect (Whisper) instead of detecting it. */
  readonly languageChoice: boolean;
  /** The engine for where it runs now is not on this computer. */
  readonly engineMissing: boolean;
  /** The app can set the missing engine up (OmniVoice's Python environment in an installed copy). */
  readonly engineSetup: boolean;
  /** Runs only on a GPU, in an engine of its own (OmniVoice, the Whisper ear). */
  readonly gpu: boolean;
  readonly runtimes: readonly SpeechRuntimeInfo[];
  /** A runtime id: the user's choice for its part, or the automatic one; null when nowhere. */
  readonly runtime: string | null;
  /** The voice follows the pace setting. */
  readonly paced: boolean;
  /** Empty for anything but a voice model. */
  readonly voices: readonly SpeechVoiceInfo[];
}
