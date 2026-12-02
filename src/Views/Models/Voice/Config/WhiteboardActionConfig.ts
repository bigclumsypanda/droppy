export const WHITEBOARD_ACTION_CONFIG = Object.freeze({
  timeoutSeconds: 600,
  /** The end of the output that goes back to the agent (and shows on the block). */
  outputChars: 3_000,
  /** Output up to this long, on one line, goes in the message's own line. */
  inlineOutputChars: 200,
  /** How long a sign-in waits for a server just written to `.mcp.json` to be read. */
  serverWaitMs: 8_000,
});
