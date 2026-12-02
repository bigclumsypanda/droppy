import type { CompanionCoat } from "../Types/CompanionCoat";
import type { CompanionEyes } from "../Types/CompanionEyes";
import type { CompanionFacewear } from "../Types/CompanionFacewear";
import type { CompanionHeadwear } from "../Types/CompanionHeadwear";
import type { CompanionOutfit } from "../Types/CompanionOutfit";
import type { CompanionShape } from "../Types/CompanionShape";
import type { CompanionTint } from "../Types/CompanionTint";

/** The places are worn together, like a wardrobe. */
export interface CompanionLook
{
  /** `theme` follows the color set. */
  readonly tint: CompanionTint;
  readonly shape: CompanionShape;
  /** One its animal does not wear reads as its build's own (`CompanionCoats.worn`). */
  readonly coat: CompanionCoat;
  readonly eyes: CompanionEyes;
  readonly sparkle: boolean;
  /** Always rosy, not only when it is pleased. */
  readonly cheeks: boolean;
  readonly head: CompanionHeadwear;
  readonly face: CompanionFacewear;
  readonly outfit: CompanionOutfit;
  /** How often it hops by itself while idle, 0 (never) to 1. */
  readonly energy: number;
}
