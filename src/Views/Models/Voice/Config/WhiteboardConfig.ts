/** A whiteboard the agent only talked on is cut after eight says; one it draws on keeps sixteen. */
export const SAYS_PER_WHITEBOARD = { spoken: 8, drawn: 16 } as const;

/** Never narrower than this many characters' worth. */
export const SECTION_MIN_WEIGHT = 24;

export const SECTION_SOUNDING_POLL_MS = 200;

/** Bars per unit of width, so every section has the same grain. */
export const SECTION_WAVE = { barsPerWeight: 1.4, minBars: 24, maxBars: 180 } as const;
