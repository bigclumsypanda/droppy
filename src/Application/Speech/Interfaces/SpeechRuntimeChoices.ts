import type { ComputeHardware } from "./ComputeHardware";

/** Choices are `auto` or a runtime id. */
export interface SpeechRuntimeChoices
{
  readonly hardware: ComputeHardware;
  readonly recognizer: string;
  readonly voice: string;
}
