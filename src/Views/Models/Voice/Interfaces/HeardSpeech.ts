export interface HeardSpeech
{
  readonly finals: readonly string[];
  /** Recognized so far. */
  readonly partial: string;
  readonly speaking: boolean;
}
