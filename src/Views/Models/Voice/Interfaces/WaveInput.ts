export interface WaveInput
{
  /** Voice input is on. */
  readonly active: boolean;
  /** 0..1. */
  readonly level: number;
  /** Else the user's. */
  readonly agent: boolean;
  /** 0..1 from its left edge; null while the pointer is away. */
  readonly pointer: number | null;
}
