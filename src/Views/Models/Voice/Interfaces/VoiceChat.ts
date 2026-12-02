import type { Utterance } from "./Utterance";

export interface VoiceChat
{
  readonly send: (utterance: Utterance) => void;
  /**
   * Droppy's voice goes on under the user's and work on their mouse or keys gives way; the words come later through
   * `send`, into the turn under way.
   */
  readonly cutIn: () => void;
  /** A draft in the composer, or the keyboard in it. */
  readonly typing: () => boolean;
  /** Only its turns are spoken. */
  readonly chatId: () => string | null;
}
