import { COMPANION_BUBBLE_HOLD } from "./Config/CompanionCameraConfig";
import type { CompanionSpot } from "./Interfaces/CompanionSpot";

/** Written straight to the element's style (the CSSOM, allowed under the release CSP), so a frame re-renders nothing. */
export class HeldPlacement
{
  static place(element: HTMLElement | null, spot: CompanionSpot | null, side: "left" | "right", scale = 1): void
  {
    if (element === null || spot === null) {
      return;
    }

    const { tail } = COMPANION_BUBBLE_HOLD;
    // Turned to the viewer's right, the face, and so the bubble, faces right; looking up, up; tilted, tilted.
    const turn = HeldPlacement.turn(spot, scale);
    const top = `top:${(spot.y * 100).toFixed(2)}%`;

    if (side === "right") {
      element.style.cssText = `left:${(spot.x * 100).toFixed(2)}%;${top};transform-origin:${tail}px 100%;transform:translate(-${tail}px,-100%) ${turn}`;

      return;
    }

    element.style.cssText = `right:${(100 - spot.x * 100).toFixed(2)}%;${top};transform-origin:calc(100% - ${tail}px) 100%;transform:translate(${tail}px,-100%) ${turn}`;
  }

  static pin(element: HTMLElement | null, spot: CompanionSpot | null, edge: "top" | "bottom", scale = 1): void
  {
    if (element === null || spot === null) {
      return;
    }

    const turn = HeldPlacement.turn(spot, scale);
    const lift = edge === "top" ? "0" : "-100%";

    element.style.cssText = `left:${(spot.x * 100).toFixed(2)}%;top:${(spot.y * 100).toFixed(2)}%;transform-origin:50% ${edge === "top" ? "0" : "100%"};transform:translate(-50%,${lift}) ${turn}`;
  }

  /** `scale`: a companion larger than the floating one enlarges what it holds and wears by as much. */
  private static turn(spot: CompanionSpot, scale: number): string
  {
    const { perspective } = COMPANION_BUBBLE_HOLD;
    const turned = `perspective(${perspective}px) rotateY(${spot.yaw.toFixed(3)}rad) rotateX(${spot.pitch.toFixed(3)}rad) rotateZ(${(-spot.roll).toFixed(3)}rad)`;

    return scale === 1 ? turned : `${turned} scale(${scale.toFixed(3)})`;
  }
}
