/** One sheet, left to right, top to bottom, each frame numbered. */
export interface DesktopFrames
{
  /** Base64 JPEG. */
  readonly data: string;
  readonly width: number;
  readonly height: number;
  readonly columns: number;
  readonly rows: number;
  /** Milliseconds after the first. */
  readonly times: readonly number[];
  /** Left out: the same as the one before them. */
  readonly skipped: number;
}
