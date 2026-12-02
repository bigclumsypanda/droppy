import type { CompanionProgramParts } from "../Interfaces/CompanionProgramParts";

/** Also drawn where another program will not build. */
export const BARE_COMPANION_PARTS: CompanionProgramParts = { body: 0, hat: 0, hair: 0, outfit: 0 };

/**
 * Per canvas: an orb needs one, the wardrobe's tiles one per hat, hairstyle and outfit on show; the one used longest
 * ago goes first.
 */
export const COMPANION_PROGRAM_LIMIT = 24;

/**
 * The fewest and most samples a shown CSS pixel gets (the screen's ratio in between) and the most along a side. Every
 * sample is ray-marched every frame and the shader softens its own edges, so more only costs; 640 keeps the largest
 * companion sharp on a screen at 125-150 %.
 */
export const COMPANION_BUFFER = Object.freeze({ least: 1.25, most: 1.5, side: 640 });
