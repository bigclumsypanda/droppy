/**
 * Replayed history is text-only: without this record a turn that only called tools, or was stopped, would vanish, and
 * the model could not tell what it already changed or that it was interrupted.
 */
export const ASSISTANT_TURN_RECORD = Object.freeze({
  open: "<turn-record>",
  close: "</turn-record>",
  heading: "Droppy's record of this turn (from its tool calls):",
  said: "Said aloud",
  shown: "Shown on the whiteboard",
  changed: "Changed",
  read: "Read",
  failed: "Failed",
  cancelled: "The user stopped this turn before it finished; changes already made stay in the document.",
  interrupted:
    "This turn was interrupted before it finished (the user's next message came in while it worked, or the app closed); it was not stopped on purpose, and changes already made stay in the document.",
  error: "This turn ended with an error",
  truncated: "The reply was cut off at the output limit.",
  maxChanges: 12,
  maxSummaryChars: 160,
  /** Kept long: what was said is the conversation itself. */
  maxSaidChars: 1500,
  maxErrorChars: 200,
  /** Further failures only by name. */
  maxExplainedFailures: 4,
});
