export const COMPANION_PACE = Object.freeze({
  /** Frames a second while it thinks or speaks; while it rests or listens; and where it stands still. */
  rates: { active: 60, resting: 30, still: 2 },
  /** How many milliseconds before its time a frame is still drawn. */
  early: 1,
  /** Milliseconds between two looks at whether the companion can be seen. */
  lookEvery: 400,
});
