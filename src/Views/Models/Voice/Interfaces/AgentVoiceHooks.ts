import type { SpokenSentence } from "./SpokenSentence";
import type { WhiteboardCues } from "./WhiteboardCues";

export interface AgentVoiceHooks
{
  /** `clock` is the audio clock now. */
  readonly said: (sentence: SpokenSentence, clock: number) => void;
  readonly cues: (cues: WhiteboardCues) => void;
  readonly idle: () => void;
}
