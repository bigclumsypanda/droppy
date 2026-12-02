import type { SayEmotion } from "@/Application/Agents/Types/SayEmotion";

export interface SpeakRequest
{
  /** Model and voice in it (`supertonic-3:4`). */
  readonly voiceId: string;
  readonly text: string;
  /** A BCP 47 subtag; the voice reads the text by that language's rules. */
  readonly language: string;
  /** 1 is the voice's own pace. */
  readonly speed: number;
  /** Voices that cannot speak with feeling ignore it. */
  readonly emotion?: SayEmotion;
  /** A voice effect's, on top of the voice's own; 1 (or none) leaves it. The length is kept. */
  readonly pitch?: number;
}
