/**
 * After a random wait between the bounds without a `say`, one of these lines is added to the next tool's result, in
 * turn, so the model does not learn to skip a line it always sees. `{seconds}`: how long it has been quiet.
 */
export const SILENCE_NUDGE = {
  minMs: 5000,
  maxMs: 7000,
  lines: [
    "[{seconds} s since you last said anything while you work. The user is watching: a few words on what you are doing now? (a say beside your next call)]",
    "[You have been quiet for {seconds} s. Tell the user briefly what this step is about (a say beside your next call), then go on.]",
    "[{seconds} s of silence. A short spoken line about what you are on keeps the user with you (a say beside your next call).]",
    "[Working without a word for {seconds} s: say in passing what you just did or will do next (a say beside your next call).]",
  ],
} as const;
