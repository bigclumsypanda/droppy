/**
 * `move` takes x, y or a screen; `resize` width, height; `left`/`right` half of its screen. Places and sizes are in the
 * desktop's own units; `screen` counts from 1.
 */
export interface DesktopWindowRequest
{
  readonly action: string;
  readonly window?: string;
  readonly x?: number;
  readonly y?: number;
  readonly width?: number;
  readonly height?: number;
  readonly screen?: number;
}
