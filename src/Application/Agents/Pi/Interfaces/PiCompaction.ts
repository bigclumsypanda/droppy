export interface PiCompaction
{
  /** Counted from the conversation's start, system messages not counted. */
  readonly count: number;
  /** The summary holds only while those messages go to the model unchanged. */
  readonly fingerprint: string;
  readonly summary: string;
}
