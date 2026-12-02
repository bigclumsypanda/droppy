import type { ComputerSoundPort } from "@/Application/Ports/Interfaces/ComputerSoundPort";

export interface ObserverHearing
{
  readonly port: ComputerSoundPort;
  /**
   * Empty id: none chosen. The sound is heard with it whether or not voice input is on (that switch is the microphone's);
   * the native side loads the recognizer when it is not loaded.
   */
  readonly recognizer: () => { readonly id: string; readonly language: string };
  readonly droppySpeaking: () => boolean;
  /** Milliseconds; the user's setting, read at each decision. */
  readonly everyMs?: () => number;
}
