export const WAVE = Object.freeze({
  /** A little under-damped: it settles with one slosh. */
  stiffness: 42,
  damping: 8.5,
  /** Seconds: a tab that slept does not jump. */
  longestStep: 0.05,
  /** Per second. */
  attack: 20,
  release: 5,
  /** Per second. */
  toneRate: 4,
  /** A share of the surface's height. */
  depth: 0.4,
  /** Shares of the height. */
  ripple: 0.055,
  swell: 0.36,
  /** Per unit of speed. */
  slosh: 0.09,
  /** The pointer's swell: height and half-width as shares of the surface; rates per second. */
  reachLift: 0.2,
  reachWidth: 0.09,
  reachStir: 0.5,
  reachRate: 7,
  reachFollow: 9,
  /** Under this the water is gone: nothing is drawn and the frames stop. */
  gone: 0.004,
  /** Pixels. */
  step: 6,
  /** Back to front: waves across, drift (radians a second), how strongly it follows the voice, how solid it is. */
  layers: [
    { waves: 1.1, drift: 0.5, gain: 1.5, fill: 0.22, crest: 0 },
    { waves: 1.9, drift: -0.8, gain: 1, fill: 0.3, crest: 0.3 },
    { waves: 2.8, drift: 1.2, gain: 0.7, fill: 0.42, crest: 0.8 },
  ],
});
