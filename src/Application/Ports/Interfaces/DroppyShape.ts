/** In the window's CSS pixels; `round` for an ellipse inside the box. */
export interface DroppyShape
{
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly round: boolean;
}
