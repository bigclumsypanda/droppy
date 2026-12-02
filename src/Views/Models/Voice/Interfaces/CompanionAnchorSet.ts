import type { CompanionPoint } from "../Types/CompanionPoint";

export interface CompanionAnchor
{
  readonly at: CompanionPoint;
  readonly out: CompanionPoint;
}

export interface CompanionAnchorSet
{
  readonly top: number;
  readonly bottom: number;
  readonly side: number;
  /**
   * How much lower its lowest point goes when the body rolls, at every `COMPANION_SINK.step` radians from upright: a
   * cube or a trapezoid tipped sideways stands on a corner, lower than its flat bottom (a ball, not at all).
   */
  readonly sinks: readonly number[];
  readonly crown: number;
  readonly tuft: CompanionPoint;
  readonly broad: boolean;
  /** Half a round body's radius over the lowest point. */
  readonly neck: number;
  /** The height hats are above and outfits below: under the bow at the temple, over the cape's shoulders where there is room. */
  readonly split: number;
  /** How much larger the face is drawn (by direction from the body's middle) for it to be as large on this body as it is meant to be. */
  readonly face: number;
  readonly temple: CompanionAnchor;
  readonly tie: CompanionAnchor;
  readonly cup: CompanionAnchor;
  readonly end: CompanionAnchor;
  readonly clasp: CompanionAnchor;
  readonly bangs: CompanionAnchor;
  readonly bangsSide: CompanionAnchor;
  readonly tail: CompanionAnchor;
}
