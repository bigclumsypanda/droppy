export const LAUNCHER_CONFIG = Object.freeze({
  feedEveryMs: 66,
  /** An ask that starts no turn this soon (no model set up, a failure) lets Droppy go anyway. */
  answerStartMs: 15_000,
  recalled: 20,
  /** In place of the bar's keys hint: the window does not grow. */
  commandRows: 3,
  /** CSS pixels: the height under the bar the list does not get (the bar, the gap, the list's padding), and a row's. */
  commandsTop: 93,
  commandRowHeight: 26,
});

export const RECALL_STEPS: ReadonlyMap<string, number> = new Map([["ArrowUp", 1], ["ArrowDown", -1]]);
