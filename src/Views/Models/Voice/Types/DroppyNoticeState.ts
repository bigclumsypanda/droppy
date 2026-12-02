/**
 * `open`: the next deed is told soon; `gathering`: a deed waits a moment for its corrections; `answering`: told, the agent
 * thinks and speaks; `resting`: answered, deeds are not told for a while.
 */
export type DroppyNoticeState = "open" | "gathering" | "answering" | "resting";
