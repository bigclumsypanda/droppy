/** In grid cells: 1-based column and row of the top left cell, and the span. */
export interface WhiteboardArea
{
  readonly column: number;
  readonly row: number;
  readonly columns: number;
  readonly rows: number;
}
