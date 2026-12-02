import type { HeardSpeech } from "./Interfaces/HeardSpeech";

/**
 * Hands-free: an open microphone stays open, and a shut one opens again after an answer to something said (not after
 * one it was shut on purpose for, nor while the user writes). Without hands-free it serves one request: it listened
 * through the answer (so the user could cut in) and closes once that is said, unless the user already says something.
 */
export class ListeningAfterAnswer
{
  static next(
    state: {
      readonly answered: boolean;
      readonly handsFree: boolean;
      readonly cutIn: boolean;
      readonly typing: boolean;
    },
    ear: { readonly open: boolean; readonly heldShut: boolean },
    turns: { readonly answeringVoice: boolean },
    voice: { readonly heard: HeardSpeech; readonly sentences: readonly unknown[] },
  ): "close" | "open" | "stay"
  {
    const { heard } = voice;
    const speaking = state.cutIn || heard.speaking || heard.partial.length > 0 || heard.finals.length > 0;

    if (ear.open) {
      return state.answered && !state.handsFree && !speaking ? "close" : "stay";
    }

    return state.handsFree && turns.answeringVoice && !ear.heldShut && !state.typing && voice.sentences.length > 0 ? "open" : "stay";
  }
}
