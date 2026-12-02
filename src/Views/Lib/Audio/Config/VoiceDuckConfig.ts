/**
 * Droppy's voice under the user's, as a compressor keyed by a voice-over ducks music: lowered quickly to about −13 dB
 * while the user speaks, brought back gently after; a duck nothing released lets go by itself after a while.
 */
export const VOICE_DUCK = {
  level: 0.22,
  attackSeconds: 0.05,
  releaseSeconds: 0.35,
  holdMs: 9_000,
} as const;
