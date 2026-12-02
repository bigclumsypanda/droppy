export interface WindowCloseHandler
{
  /** False keeps the window open. Not time bounded: it may wait for the user. */
  decide(): Promise<boolean>;
  /** The window goes when it is done or after a short bound. */
  close(): Promise<void>;
}
