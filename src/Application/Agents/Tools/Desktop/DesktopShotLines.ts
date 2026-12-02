import type { DesktopShot } from "@/Application/Ports/Interfaces/DesktopShot";

/**
 * Size, screen pixels per picture pixel, scale, numbers drawn and the pointer: so the agent can check an aim instead of
 * guessing what the scaling ate.
 */
export class DesktopShotLines
{
  static picture(shot: DesktopShot): string
  {
    const frame = shot.frame;

    if (frame === undefined) {
      return `Picture ${shot.width}×${shot.height}.`;
    }

    const moving = frame.moving ? " It was still moving when pictured (an animation): look again before aiming at what moves." : "";

    if (frame.closeUp) {
      return `Your close-up again after it (${shot.width}×${shot.height}, the same region): aim in it with zoomed: true. ${DesktopShotLines.pointer(shot)}${moving}`;
    }

    const scale = frame.scalePercent === undefined ? "" : `, window scale ${frame.scalePercent} %`;
    const marks = frame.numbered ? "numbers drawn" : "clean, no numbers";

    return `Picture ${shot.width}×${shot.height} (${marks}) of a window ${frame.screenWidth}×${frame.screenHeight} on the screen: 1 pixel here is ${frame.perPixel} of the screen's${scale}. ${
      DesktopShotLines.pointer(shot)
    }${moving}`;
  }

  static closeUp(region: readonly [number, number, number, number], shot: DesktopShot): string
  {
    const [left, top, right] = region;
    const factor = Math.round((Math.abs(right - left) / Math.max(shot.width, 1)) * 1000) / 1000;

    return `Up close: ${region.join(", ")} of the last picture, enlarged to ${shot.width}×${shot.height}. Aim at it in its own pixels with screen_point zoomed: true (x here is ${
      Math.min(left, right)
    } + x × ${factor} of the last picture, y is ${Math.min(top, region[3])} + y × ${factor}). ${DesktopShotLines.pointer(shot)}`;
  }

  private static pointer(shot: DesktopShot): string
  {
    const at = shot.frame?.pointer;

    return at === undefined ? "The pointer is off this picture." : `The pointer is at ${at[0]}, ${at[1]} of this picture.`;
  }
}
