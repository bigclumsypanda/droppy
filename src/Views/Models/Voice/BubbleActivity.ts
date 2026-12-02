import type { HeardSpeech } from "./Interfaces/HeardSpeech";
import type { SpokenSentence } from "./Interfaces/SpokenSentence";
import type { AgentActivityKind } from "./Types/AgentActivityKind";

/**
 * "listening" only from the user's first recognized word, not merely an open microphone; nothing while Droppy speaks
 * (its words are the caption then).
 */
export class BubbleActivity
{
  /** How long a sentence's words stay up after it was said (the captions), the bubble waiting that long. */
  static readonly LINGER_S = 1.2;

  static of(state: { readonly dictating: boolean; readonly working: boolean; readonly activity: AgentActivityKind | null }): AgentActivityKind | null
  {
    if (state.dictating) {
      return "listening";
    }

    if (state.activity === "watching" || state.activity === "hearing") {
      return state.activity;
    }

    // Still working with nothing named (its turn done, its first words still being made into speech): thinking.
    return state.working ? state.activity ?? "thinking" : null;
  }

  /** Null between sentences. */
  static said(sentences: readonly SpokenSentence[], now: number): SpokenSentence | null
  {
    return sentences.filter((sentence) => sentence.startsAt >= 0 && sentence.startsAt <= now && now <= sentence.startsAt + sentence.duration + BubbleActivity.LINGER_S).at(-1)
      ?? null;
  }

  static dictating(heard: HeardSpeech): boolean
  {
    return heard.partial.trim().length > 0 || heard.finals.some((final) => final.trim().length > 0);
  }
}
