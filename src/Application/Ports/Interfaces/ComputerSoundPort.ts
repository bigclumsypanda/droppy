import type { ComputerSoundEvent } from "@/Application/Speech/Interfaces/ComputerSoundEvent";

/**
 * Recognized with the microphone's recognizer, in a session of its own beside the microphone's. Where the system can,
 * Droppy's own voice is left out (`ownVoiceExcluded`).
 */
export interface ComputerSoundPort
{
  /** Rejects where this system cannot capture its sound. */
  startComputerSound(
    request: { readonly recognizerId: string; readonly language: string },
    onEvent: (event: ComputerSoundEvent) => void,
  ): Promise<{ readonly session: number; readonly ownVoiceExcluded: boolean }>;
  /** What is being said now, recognized at once; the session goes on with what comes after. */
  cutComputerSound(session: number): Promise<string>;
  stopComputerSound(session: number): Promise<void>;
}
