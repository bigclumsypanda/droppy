import type { SayEmotion } from "@/Application/Agents/Types/SayEmotion";
import type { TimedWord } from "@/Application/Speech/Interfaces/TimedWord";

/** Words timed on the audio clock. */
export interface SpokenSentence
{
  readonly id: string;
  /** Tool call id; `text` for plain text, `replay` for a replay. */
  readonly source: string;
  /** The line of a `say` it belongs to (`<call id>#<line id>`): a section of the whiteboard's voice. */
  readonly line?: string;
  readonly emotion: SayEmotion;
  readonly text: string;
  /** Seconds on the playback clock. */
  readonly startsAt: number;
  readonly duration: number;
  /** Seconds from `startsAt`. */
  readonly words: readonly TimedWord[];
}
