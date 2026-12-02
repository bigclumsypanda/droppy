export const AGENT_BACKGROUND = Object.freeze({
  /** Last characters of a job's output quoted in the message about its end. */
  endingChars: 1_500,
  /** Seconds. */
  maxWaitSeconds: 60,
  waitStepMs: 500,
  /** Its last characters. */
  readChars: 12_000,
  /** Shortest and longest wait, in seconds. */
  pingSeconds: [5, 24 * 60 * 60] as const,
});
