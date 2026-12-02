export const LOUDNESS = Object.freeze({
  /** The loudness of speech, as the RMS of its voiced moments (about −20 dBFS). */
  target: 0.1,
  /** A moment this quiet is a pause, not speech: it does not count towards a sentence's loudness. */
  voicedFloor: 0.008,
  /** A moment, in seconds. */
  frameSeconds: 0.02,
  /** How much of the way to the target a sentence is brought: a light touch keeps the voice's own rise and fall. */
  strength: 0.7,
  /** The most a sentence is made louder or quieter (×2 is +6 dB). */
  maxGain: 2,
  minGain: 0.5,
  /** Above this a sample is bent softly under full scale instead of clipping. */
  knee: 0.9,
});
