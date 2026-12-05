import type { SayEmotion } from "@/Application/Agents/Types/SayEmotion";

/** When it was asked for: ISO time, null when unknown. */
export interface SaidLine
{
  /** The tool call id: a section of the whiteboard's voice, replayed on its own. */
  readonly key: string;
  readonly text: string;
  /** The words with their sounds (`[laughter]`), as a replay speaks them. */
  readonly spoken: string;
  readonly emotion: SayEmotion;
  readonly language?: string | undefined;
  readonly at: string | null;
}
