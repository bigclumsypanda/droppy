import type { SpeechModelLoad } from "@/Application/Speech/Interfaces/SpeechModelLoad";

export interface ShownModelLoad
{
  readonly load: SpeechModelLoad;
  /** `performance.now()`. */
  readonly startedAt: number;
}
