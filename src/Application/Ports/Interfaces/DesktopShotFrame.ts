/** How the picture stands to the screen, so an aim can be checked (`desktop::ShotInfo`). */
export interface DesktopShotFrame
{
  /** The window (or the close-up's region) in the screen's own pixels. */
  readonly screenWidth: number;
  readonly screenHeight: number;
  /** Screen pixels per picture pixel. */
  readonly perPixel: number;
  /** Percent (125 when Windows enlarges it by a quarter); absent where unknown. */
  readonly scalePercent?: number;
  /** In the picture's pixels; absent when off the picture. */
  readonly pointer?: readonly [number, number];
  readonly numbered: boolean;
  /** Still moving when pictured: what moves may be elsewhere now. */
  readonly moving: boolean;
  /** The last close-up taken again after an action aimed in it, not the whole window. */
  readonly closeUp: boolean;
}
