import type { SpokenSentence } from "./SpokenSentence";

export interface SentenceVoicingOptions
{
  readonly sentence: Pick<SpokenSentence, "id" | "source" | "line" | "emotion" | "text">;
  /** Characters a second: the guess a sentence that comes in parts is paced by. */
  readonly charsPerSecond: number;
  /** Seconds after the sentence before it (`SpeechPauses`); a breath when not told. */
  readonly pauseSeconds?: number;
  /** Called again once the sentence's length is settled. */
  readonly onCaption: (sentence: SpokenSentence) => void;
}
