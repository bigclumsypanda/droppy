import type { HeardSpeech } from "./HeardSpeech";
import type { Utterance } from "./Utterance";

export interface VoiceEarHooks
{
  readonly heard: (heard: HeardSpeech) => void;
  readonly opened: () => void;
  /** `error` says why it could not open or stay open. */
  readonly closed: (error: string | null) => void;
  readonly utterance: (utterance: Utterance) => void;
  /** Heard while Droppy thinks or speaks: false drops it (not the user cutting in). */
  readonly candidate: (heard: HeardSpeech) => boolean;
}
