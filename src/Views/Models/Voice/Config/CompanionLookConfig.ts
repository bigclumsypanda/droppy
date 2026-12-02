import type { CompanionTint } from "@/Application/Preferences/Types/CompanionTint";

import type { CompanionPalette } from "../Interfaces/CompanionPalette";

/**
 * sRGB: the body, the lighter water (also the listening color), the cheeks. Bodies are mid-bright and saturated so the
 * dark face reads on them and their edge reads on light and dark pages alike.
 */
export const COMPANION_TINTS: Readonly<Record<Exclude<CompanionTint, "theme">, CompanionPalette>> = {
  rain: { core: [0.27, 0.63, 0.96], flow: [0.6, 0.86, 1], glow: [1, 0.58, 0.66] },
  lagoon: { core: [0.06, 0.66, 0.72], flow: [0.48, 0.92, 0.88], glow: [1, 0.62, 0.58] },
  mint: { core: [0.28, 0.78, 0.55], flow: [0.68, 0.95, 0.76], glow: [1, 0.64, 0.62] },
  sunset: { core: [0.98, 0.52, 0.28], flow: [1, 0.78, 0.46], glow: [1, 0.36, 0.44] },
  coral: { core: [1, 0.5, 0.44], flow: [1, 0.77, 0.68], glow: [1, 0.32, 0.4] },
  rose: { core: [0.96, 0.46, 0.64], flow: [1, 0.74, 0.82], glow: [1, 0.3, 0.42] },
  lilac: { core: [0.74, 0.62, 0.97], flow: [0.91, 0.84, 1], glow: [1, 0.56, 0.74] },
  grape: { core: [0.56, 0.42, 0.92], flow: [0.8, 0.7, 1], glow: [1, 0.56, 0.74] },
  gold: { core: [0.95, 0.72, 0.2], flow: [1, 0.9, 0.52], glow: [1, 0.46, 0.34] },
  // Fair skin, for a face that is a person's.
  peach: { core: [0.97, 0.78, 0.64], flow: [1, 0.9, 0.82], glow: [1, 0.46, 0.46] },
  // Olive skin green, an ogre's or a goblin's: the shade of the green ears (`CompanionCharacterShaders`).
  swamp: { core: [0.52, 0.66, 0.3], flow: [0.78, 0.9, 0.55], glow: [1, 0.56, 0.5] },
  // Night ink: so dark that its face is drawn in light instead of ink (the shader decides by the body's brightness).
  ink: { core: [0.14, 0.16, 0.34], flow: [0.4, 0.46, 0.78], glow: [1, 0.5, 0.68] },
  // Clear glass (`COMPANION_PAINTS`): what is behind shows through its middle.
  glass: { core: [0.72, 0.87, 0.95], flow: [0.95, 0.99, 1], glow: [1, 0.6, 0.66] },
  // Every color at once (`COMPANION_PAINTS`); these are the colors of its shadow and its cheeks.
  rainbow: { core: [0.62, 0.52, 0.96], flow: [0.86, 0.86, 1], glow: [1, 0.5, 0.62] },
};

/** The tints that are a way of painting the body and not only its colors (`u_wear.w`). */
export const COMPANION_PAINTS: Readonly<Partial<Record<CompanionTint, number>>> = { rainbow: 1, glass: 2 };

/** How strongly cheeks that are always rosy show (`u_feel.w`; a pleased face is about 1.7). */
export const COMPANION_ROSY_CHEEKS = 2.3;
