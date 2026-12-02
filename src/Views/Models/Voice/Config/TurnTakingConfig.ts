/** The recognizer's words decide, since they also tell the user's voice from Droppy's own coming back. */
export const BARGE_IN = Object.freeze({
  /** Words the user must say before Droppy stops: one alone is usually a murmur of assent ("uh-huh", "mhm"), not a turn. */
  minWords: 2,
  /** The share of the heard words Droppy is saying itself from which they count as its own echo. */
  echoShare: 0.6,
  /** Characters from the end. */
  heardChars: 400,
});
