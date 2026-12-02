import type { SayEmotion } from "@/Application/Agents/Types/SayEmotion";

export interface SayLine
{
  /** `0`, `1`, … (`text` for the call's plain words); stable while the call streams. */
  readonly id: string;
  readonly emotion: SayEmotion;
  readonly text: string;
  /** When the agent named it; otherwise the words' own letters tell. */
  readonly language?: string;
}
