export const COMPANION_BUSY = Object.freeze({
  /** Per second, exponential. */
  rate: 3,
  bob: 0.028,
  bobRate: 4.4,
  /** Radians. */
  rock: 0.07,
  rockRate: 1.6,
  down: -0.18,
  /** Seconds. */
  peekEvery: [3, 7] as const,
  peekFor: 0.8,
});
