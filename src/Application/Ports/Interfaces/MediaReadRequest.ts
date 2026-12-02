export interface MediaReadRequest
{
  /** Absolute. */
  readonly path: string;
  /** Seconds; 0 when absent. */
  readonly from?: number;
  /** Absent: as long as the recognizer hears in about twelve seconds (the whole file when nothing is heard). */
  readonly to?: number;
  /** Videos only; 0 or absent: none. */
  readonly frames?: number;
  /** "auto" language detects; absent: nothing is heard. */
  readonly recognizer?: string;
  readonly language?: string;
  readonly readText?: boolean;
}
