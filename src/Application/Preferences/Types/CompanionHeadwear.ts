import type { CompanionHair } from "./CompanionHair";
import type { CompanionHat } from "./CompanionHat";

/** A hat or a hairstyle, never both (they would stand in each other's place). */
export type CompanionHeadwear = CompanionHat | Exclude<CompanionHair, "none">;
