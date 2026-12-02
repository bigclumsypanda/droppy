/**
 * `open` while the user has the floor; `guarded` while Droppy thinks or speaks (heard only as a possible interruption);
 * `muted` when interrupting by voice is switched off.
 */
export type ListeningMode = "open" | "guarded" | "muted";
