import type { SpeechEngineSetupStepName } from "../Types/SpeechEngineSetupStepName";

export interface SpeechEngineSetupStep
{
  readonly id: string;
  readonly step: SpeechEngineSetupStepName;
  /** Where on the whole way the step begins, 0..1. */
  readonly share: number;
}
