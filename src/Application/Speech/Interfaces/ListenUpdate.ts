export interface ListenUpdate
{
  readonly finals: readonly string[];
  /** Null when nothing new. */
  readonly partial: string | null;
  readonly speaking: boolean;
  /** 0..1. */
  readonly level: number;
}
