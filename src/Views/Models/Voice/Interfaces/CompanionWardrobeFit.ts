import type { CompanionPoint } from "../Types/CompanionPoint";

export interface CompanionBuild
{
  /** `BODY`: 0 a ball, 1 a soft cube, 2 a trapezoid, 3 a star, 4-9 an animal. */
  readonly body: number;
  /** `u_shape.x`; only a ball has one. */
  readonly tip: boolean;
  /** Its girth shrinks to keep its volume. */
  readonly stretch: number;
  /** Added to the frame's ripple. */
  readonly wobble: number;
  /** 1 on a round body. */
  readonly face: number;
  /** Turned to the pointer, its near corners come out above and below it (`COMPANION_VIEW.cornered`). */
  readonly corners: boolean;
  /** Its radii (`u_blob`); null for a drop. */
  readonly blob: CompanionPoint | null;
  /** `u_breed`; null for a drop. */
  readonly breed: readonly [number, number, number, number] | null;
  /** How far an animal's parts (ears, tufts) reach above its body's top, and its tail or cheeks beyond its sides. */
  readonly crest: number;
  readonly aside: number;
}

export interface CompanionHatFit
{
  /** `HAT`. */
  readonly code: number;
  /** In body radii above the middle of a round head; 0 where it does not rise above the head. */
  readonly top: number;
  /**
   * How far from the head's axis it rests on the head: it is lifted or lowered to the head's height there
   * (`CompanionAnchors.seat`, `u_shape.z`). Null for what is worn at the temple or fits itself to the head.
   */
  readonly seat: number | null;
  /**
   * How high the top of a head may reach inside it, measured on a round head; it is lifted until a higher top (a
   * tip) is hidden under it. Null for what a top may poke through or stand beside.
   */
  readonly hides: number | null;
  readonly aside: number;
}

export interface CompanionHairFit
{
  /** `HAIR`. */
  readonly code: number;
  /** How far above the top of a head it reaches (0 where it does not), and how far above the end of a tip. */
  readonly over: number;
  readonly overTip: number;
  /** How far beyond where it leaves the head it reaches sideways; 0 where it stays within the body. */
  readonly aside: number;
}
