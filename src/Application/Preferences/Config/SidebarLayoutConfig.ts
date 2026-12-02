/**
 * Percent of the sidebar's height below its search that the chats with no project may take; the list scrolls beyond
 * it. `step` is for the arrow keys on its handle.
 */
export const SIDEBAR_CHATS_SHARE = { min: 20, max: 50, fallback: 50, step: 5 } as const;
