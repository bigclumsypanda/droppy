/**
 * Milliseconds after a deed before it is told, so that a quick correction (dragged again, another click) goes with it:
 * after a drop, after a click series' last poke, after a shake is let go of, after the size settled.
 */
export const DROPPY_NOTICE_SETTLE = { tripleClick: 600, moved: 900, shaken: 500, resized: 1200 } as const;

/**
 * Milliseconds after Droppy has answered a notice (thought and spoken to its last word) during which what the user does
 * is not told: small corrections right after an answer would only pile up behind it.
 */
export const DROPPY_NOTICE_REST = 5000;

/** A notice nothing starts answering within this many milliseconds (no chat to hear it) counts as answered. */
export const DROPPY_NOTICE_UNANSWERED = 4000;

/** Milliseconds between clicks that still count as one series. */
export const DROPPY_TAP_GAP = 450;

/** Clicks before the first poke: the third click of a series is the first poke. */
export const DROPPY_PLAIN_CLICKS = 2;
