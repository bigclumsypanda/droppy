/** The Tauri adapter rejects with `native.unavailable` until an implementation lands. */

export interface WindowState
{
  readonly x?: number;
  readonly y?: number;
  readonly width: number;
  readonly height: number;
  readonly maximized: boolean;
}
