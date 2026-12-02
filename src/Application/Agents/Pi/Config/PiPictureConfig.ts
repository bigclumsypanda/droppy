export const PI_PICTURES = Object.freeze({
  /**
   * Every request carries the whole conversation: ten screen shots in a turn would go ten times over, a thousand tokens
   * and more each, though only the latest show the screen as it is.
   */
  keep: 3,
  /**
   * Older pictures are left out this many at a time: every change to an earlier message costs the provider's prompt cache
   * from there on, so from `keep` to `keep + step - 1` pictures go whole.
   */
  step: 4,
  note: "[An earlier picture, left out to save room; take a new one if you need it.]",
  /** These answer with a picture of the screen after the action: a later one shows it as it is now. */
  actions: new Set(["screen_act", "screen_keys", "screen_point"]),
  /** Pictures a later action's picture makes stale; frames of motion stay (they record what moved). */
  screens: new Set(["screen_act", "screen_keys", "screen_point", "screen_shot"]),
  staleNote: "[The picture of the screen then, left out: a later action's picture shows it as it is now.]",
});
