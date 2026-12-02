/**
 * Seconds before a sentence: short between the sentences of one `say` line, longer between lines, longer after a long
 * line or a question, never twice quite the same.
 */
export const SPEECH_PAUSES = Object.freeze({
  /** By how the sentence before ended. */
  sentence: Object.freeze({ comma: 0.12, stop: 0.18, ask: 0.22, trail: 0.3 }),
  /** A share of the pause, either way. */
  sentenceJitter: 0.25,
  phraseMin: 0.3,
  phraseMax: 0.6,
  /** Shares of the range, adding up to one. */
  phraseWeights: Object.freeze({ length: 0.35, ending: 0.25, chance: 0.4 }),
  /** Characters. */
  longPhraseChars: 160,
  /** 0..1. */
  endings: Object.freeze({ comma: 0.1, stop: 0.35, ask: 0.75, exclaim: 0.5, trail: 1 }),
});
