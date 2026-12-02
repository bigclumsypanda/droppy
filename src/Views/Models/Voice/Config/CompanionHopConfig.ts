export const COMPANION_HOP = Object.freeze({
  /** Seconds between hops at full energy (a random moment in the range); half the energy waits twice as long. */
  every: [2.5, 6] as const,
  /** How long one hop takes, in seconds, and which parts of it are the crouch and the flight (the rest is the landing). */
  lasts: 0.85,
  crouch: 0.22,
  flight: 0.48,
  /** How high it jumps (in body radii) at no energy and how much higher at full. */
  height: 0.08,
  heightGain: 0.07,
  squash: 0.1,
  /** How often, at full energy, a second hop follows the first at once, and how soon. */
  again: 0.35,
  againIn: 0.08,
});
