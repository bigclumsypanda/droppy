/** The screen under the pointer, as the user sees it. */
export interface DesktopGlance
{
  /** Base64 JPEG. */
  readonly data: string;
  readonly width: number;
  readonly height: number;
  /** Brightness in 16 × 16 cells, row by row: tells a changed screen from the same one. */
  readonly print: readonly number[];
  /** When the system tells it. */
  readonly front: string | null;
}
