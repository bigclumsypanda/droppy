/**
 * Each effect at strength 0 and 1 (in between is linear). Measured on Supertonic (Ava, James) and OmniVoice (Henry):
 * Whisper hears every effect at full strength as well as the plain voice, and each costs under 2 % of real time.
 * `level` (at strength 0, ¼, ½ and 1) brings each back to the plain voice's loudness (RMS).
 */
export const VOICE_EFFECT_SOUNDS = {
  /** A metal tube (a comb a pitch period long) and a slow ring modulator. */
  robot: { level: [1, 1.25, 1.45, 2.3], combSeconds: 0.0071, feedback: [0.3, 0.72], ringHz: 42, ring: [0.15, 0.55], wet: [0.35, 1] },
  /** A ring modulator high in the voice and a wobble. */
  alien: { level: [1, 1.19, 1.25, 1.32], ringHz: 310, ring: [0.2, 0.65], wobbleHz: 5.5, wobbleSeconds: [0.0006, 0.0022] },
  /** A small speaker over a radio: the band of a phone line, overdriven. */
  radio: { level: [1, 0.44, 0.3, 0.2], lowHz: [250, 520], highHz: [4200, 2600], presenceHz: 1700, presenceDb: [3, 8], drive: [1.5, 9], wet: [0.6, 1] },
  /** Repeats a quarter second apart, each darker. */
  echo: { level: [1, 1, 1, 0.97], delaySeconds: 0.26, feedback: [0.18, 0.42], wet: [0.25, 0.5], darkHz: 3200 },
  /** A room with a noise-built tail. */
  hall: { level: [1, 1.1, 1.16, 1.24], decaySeconds: [0.55, 2.4], preDelaySeconds: 0.02, wet: [0.18, 0.5], dry: [1, 0.8] },
  /** Two more voices a few milliseconds late, drifting, left and right. */
  chorus: { level: [1, 0.93, 0.9, 0.81], delaySeconds: [0.017, 0.026], rateHz: [0.7, 1.13], depthSeconds: [0.0012, 0.0045], wet: [0.3, 0.7], spread: 0.6 },
  /** Low-passed, resonant and wavering. */
  underwater: { level: [1, 1.27, 1.06, 0.71], cutoffHz: [1600, 480], resonance: [2, 6], wobbleHz: 4.5, wobbleSeconds: [0.0008, 0.0025], wet: [0.6, 1] },
  /** Lowered in Rust; a little more chest. */
  deep: { level: [1, 0.96, 0.9, 0.8], shelfHz: 220, shelfDb: [1, 4] },
  /** Raised in Rust; nothing more here. */
  chipmunk: { level: [1, 1, 1, 0.97] },
  /** A limiter after every effect, so a peak an effect raised never clips: dB, seconds. */
  limiter: { thresholdDb: -2, kneeDb: 0, ratio: 20, attackSeconds: 0.002, releaseSeconds: 0.12 },
  /** Chromium's compressor adds its own make-up gain, (1 / gain at full scale)^0.6: +1.1 dB with this limiter, taken off. */
  afterLimiter: 0.877,
  /** A tail counts as heard down to this share of its start (−30 dB): the microphone waits that long after the voice. */
  audibleTail: 0.0316,
  /** Strengths `level` is given at. */
  levelAt: [0, 0.25, 0.5, 1],
} as const;
