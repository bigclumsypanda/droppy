import type { HeardSpeech } from "./HeardSpeech";
import type { SpokenSentence } from "./SpokenSentence";
import type { WhiteboardCues } from "./WhiteboardCues";

export type VoicePhase = "idle" | "listening" | "thinking" | "speaking";

export interface VoiceSnapshot
{
  readonly phase: VoicePhase;
  readonly listening: boolean;
  readonly heard: HeardSpeech;
  /** The one being said last. */
  readonly sentences: readonly SpokenSentence[];
  readonly cues: WhiteboardCues;
  /** `microphone-denied`, or a message. */
  readonly error: string | null;
}
