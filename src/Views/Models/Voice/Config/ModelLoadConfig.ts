export const MODEL_LOAD = Object.freeze({
  /** A quicker load (a model on the CPU) is not shown at all. */
  showAfterMs: 300,
  readyHoldMs: 900,
  failedHoldMs: 6000,
  /** Timed by the last load, the bar stops short of full until the model says it is ready. */
  timedCap: 0.95,
});
