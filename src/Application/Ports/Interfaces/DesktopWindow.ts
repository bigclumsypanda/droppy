/** Coordinates are physical pixels. */
export interface DesktopWindow
{
  readonly handle: number;
  readonly title: string;
  /** The program, e.g. `blender.exe`. */
  readonly app: string;
  readonly minimized: boolean;
  readonly bounds: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
}
