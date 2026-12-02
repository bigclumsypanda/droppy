import type { CompanionTouchFace } from "./CompanionTouchFace";

/** What the user's hands do to the companion this frame, laid over its feeling and pose (`CompanionHandling`). */
export interface CompanionTouch
{
  readonly face: CompanionTouchFace;
  /** Added to its stretch: below zero squashed, above stretched. */
  readonly squash: number;
  /** Radians added to its tilt: a wobble. */
  readonly roll: number;
  /** Where it looks instead of where it would, -1..1 each way (y up); null leaves its gaze alone. */
  readonly gaze: { readonly x: number; readonly y: number } | null;
  /** Radians the page turns the whole companion by about `grip` (clockwise on screen): it hangs and swings from the hand. */
  readonly swing: number;
  /** Where the hand holds it, 0..1 of its square from the top left. */
  readonly grip: { readonly x: number; readonly y: number };
  /** Something still moves: it must be drawn at the full rate. */
  readonly lively: boolean;
}
