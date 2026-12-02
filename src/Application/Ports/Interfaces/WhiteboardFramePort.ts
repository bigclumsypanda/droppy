/**
 * Served from Droppy's own frame scheme with a policy of its own, so its scripts run in a sandboxed iframe while the
 * app's policy stays strict.
 */
export interface WhiteboardFramePort
{
  /** Answers the URL an iframe loads it from. */
  putWhiteboardFrame(html: string): Promise<string>;
}
