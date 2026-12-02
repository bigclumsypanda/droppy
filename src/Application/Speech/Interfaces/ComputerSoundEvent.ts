export interface ComputerSoundEvent
{
  readonly finals: readonly string[];
  readonly speaking: boolean;
  /** Hearing ended by itself (the recognizer was unloaded, the device went away), with why. */
  readonly ended: string | null;
}
