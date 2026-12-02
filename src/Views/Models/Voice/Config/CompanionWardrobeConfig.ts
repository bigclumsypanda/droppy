import type { CompanionEyes } from "@/Application/Preferences/Types/CompanionEyes";
import type { CompanionFacewear } from "@/Application/Preferences/Types/CompanionFacewear";
import type { CompanionHair } from "@/Application/Preferences/Types/CompanionHair";
import type { CompanionHat } from "@/Application/Preferences/Types/CompanionHat";
import type { CompanionOutfit } from "@/Application/Preferences/Types/CompanionOutfit";
import type { CompanionShape } from "@/Application/Preferences/Types/CompanionShape";

import type { CompanionBuild, CompanionHairFit, CompanionHatFit } from "../Interfaces/CompanionWardrobeFit";

const DROP = { wobble: 0, face: 1, corners: false, blob: null, breed: null, crest: 0, aside: 0 } as const;
const ANIMAL = { tip: false, stretch: 1, wobble: 0.004, face: 1, corners: false } as const;

/**
 * Where things sit on each body is measured on its shape (`CompanionAnchors`), so the whole wardrobe fits every one.
 * An animal's parts reach `crest` above its top and `aside` beyond its sides.
 */
export const COMPANION_BUILDS: Readonly<Record<CompanionShape, CompanionBuild>> = {
  round: { ...DROP, body: 0, tip: false, stretch: 1 },
  drop: { ...DROP, body: 0, tip: true, stretch: 1 },
  tall: { ...DROP, body: 0, tip: true, stretch: 1.12 },
  jelly: { ...DROP, body: 0, tip: false, stretch: 0.84, wobble: 0.022 },
  cube: { ...DROP, body: 1, tip: false, stretch: 1, wobble: 0.004, face: 0.95, corners: true },
  trapezoid: { ...DROP, body: 2, tip: false, stretch: 1, wobble: 0.004, face: 0.9, corners: true },
  star: { ...DROP, body: 3, tip: false, stretch: 1, wobble: 0.004, face: 0.68 },
  kitten: { ...ANIMAL, body: 4, blob: [1, 0.95, 0.95], breed: [1, 0, 0, 0], crest: 0.36, aside: 0.2 },
  chonk: { ...ANIMAL, body: 4, blob: [1.16, 0.9, 1.02], breed: [0.78, 0, 1, 0], crest: 0.24, aside: 0.12 },
  lynx: { ...ANIMAL, body: 4, blob: [1, 1, 0.95], breed: [1.12, 1, 0.7, 0], crest: 0.72, aside: 0.2 },
  rat: { ...ANIMAL, body: 5, blob: [0.94, 0.9, 1], breed: [1, 0, 1, 0], crest: 0.08, aside: 0.36 },
  mouse: { ...ANIMAL, body: 5, blob: [0.9, 0.9, 0.92], breed: [1.3, 0, 0.75, 0], crest: 0.17, aside: 0.36 },
  dumbo: { ...ANIMAL, body: 5, blob: [0.96, 0.9, 1], breed: [1.1, 1, 0.9, 0], crest: 0, aside: 0.36 },
  puppy: { ...ANIMAL, body: 6, blob: [1.02, 0.95, 0.98], breed: [0, 0.9, 0, 0], crest: 0, aside: 0.12 },
  shiba: { ...ANIMAL, body: 6, blob: [1, 0.96, 0.97], breed: [1, 1, 1, 0], crest: 0.27, aside: 0.05 },
  pug: { ...ANIMAL, body: 6, blob: [1.06, 0.92, 0.98], breed: [2, 0.45, 1, 1], crest: 0.03, aside: 0.12 },
  hamster: { ...ANIMAL, body: 7, blob: [1.1, 0.92, 1], breed: [0.75, 1, 0, 0], crest: 0.03, aside: 0.05 },
  dwarf: { ...ANIMAL, body: 7, blob: [1.02, 0.98, 1], breed: [0.55, 0.8, 0, 0], crest: 0.02, aside: 0 },
  stuffed: { ...ANIMAL, body: 7, blob: [1.06, 0.92, 0.98], breed: [1.3, 0.9, 0, 0], crest: 0.03, aside: 0.16 },
  panda: { ...ANIMAL, body: 8, blob: [1.08, 0.95, 1], breed: [0, 0, 0, 0], crest: 0.05, aside: 0.08 },
  cub: { ...ANIMAL, body: 8, blob: [1, 1, 1], breed: [1, 0, 0, 0], crest: 0.06, aside: 0.04 },
  owl: { ...ANIMAL, body: 9, blob: [0.96, 1.05, 0.94], breed: [0, 0, 0, 0], crest: 0, aside: 0.12 },
  horned: { ...ANIMAL, body: 9, blob: [0.98, 1.04, 0.94], breed: [1, 0, 0, 0], crest: 0.3, aside: 0.12 },
  owlet: { ...ANIMAL, body: 9, blob: [1, 0.98, 0.98], breed: [0.45, 1, 0, 0], crest: 0.05, aside: 0.12 },
};

/**
 * A hat that rests on the head is lifted onto a tip or a star's point, or lowered onto a flat top; a beanie fits
 * itself over any top. `aside`: how far it reaches beyond the body's widest side.
 */
export const COMPANION_HAT_FITS: Readonly<Record<CompanionHat, CompanionHatFit>> = {
  none: { code: 0, top: 0, seat: null, hides: null, aside: 0 },
  leaf: { code: 1, top: 1.37, seat: 0, hides: null, aside: 0 },
  bow: { code: 2, top: 0, seat: null, hides: null, aside: 0 },
  cap: { code: 3, top: 1.27, seat: 0.51, hides: 1.17, aside: 0 },
  flower: { code: 4, top: 0, seat: null, hides: null, aside: 0 },
  crown: { code: 5, top: 1.22, seat: 0.33, hides: null, aside: 0 },
  beanie: { code: 6, top: 0, seat: null, hides: null, aside: 0 },
  party: { code: 7, top: 1.58, seat: 0.3, hides: null, aside: 0 },
  tophat: { code: 8, top: 1.72, seat: 0.42, hides: 1.52, aside: 0 },
  fedora: { code: 9, top: 1.4, seat: 0.52, hides: 1.24, aside: 0 },
  derby: { code: 10, top: 1.32, seat: 0.45, hides: 1.22, aside: 0.02 },
  cowboy: { code: 11, top: 1.4, seat: 0.52, hides: 1.3, aside: 0 },
  chef: { code: 12, top: 1.76, seat: 0.52, hides: 1.52, aside: 0 },
  propeller: { code: 13, top: 1.46, seat: 0.55, hides: 1.16, aside: 0 },
  cone: { code: 14, top: 1.82, seat: 0.4, hides: 1.5, aside: 0 },
  tinfoil: { code: 15, top: 1.52, seat: 0.48, hides: 1.36, aside: 0 },
  clown: { code: 16, top: 1.3, seat: null, hides: null, aside: 0.22 },
  tricorn: { code: 17, top: 1.46, seat: 0.5, hides: 1.24, aside: 0.16 },
  elfears: { code: 18, top: 1.0, seat: null, hides: null, aside: 0.36 },
  ogreears: { code: 19, top: 1.06, seat: null, hides: null, aside: 0.26 },
};

export const COMPANION_BEANIE_OVER = 0.26;

export const COMPANION_HAIR_FITS: Readonly<Record<CompanionHair, CompanionHairFit>> = {
  none: { code: 0, over: 0, overTip: 0, aside: 0 },
  curl: { code: 1, over: 0.27, overTip: 0.05, aside: 0 },
  tuft: { code: 2, over: 0.36, overTip: 0.05, aside: 0 },
  bangs: { code: 3, over: 0, overTip: 0, aside: 0 },
  ponytail: { code: 4, over: 0, overTip: 0, aside: 0.72 },
};

/** `code` is the shader's `OUTFIT`; `aside` how far beyond the body it reaches sideways. */
export const COMPANION_OUTFIT_FITS: Readonly<Record<CompanionOutfit, { readonly code: number; readonly aside: number }>> = {
  none: { code: 0, aside: 0 },
  scarf: { code: 1, aside: 0.08 },
  bowtie: { code: 2, aside: 0 },
  cape: { code: 3, aside: 0.26 },
  headphones: { code: 4, aside: 0.08 },
  chain: { code: 5, aside: 0.04 },
  tuxedo: { code: 6, aside: 0.05 },
  hoodie: { code: 7, aside: 0.14 },
  bandana: { code: 8, aside: 0.06 },
  lei: { code: 9, aside: 0.1 },
  ruff: { code: 10, aside: 0.22 },
  robe: { code: 11, aside: 0.05 },
  labcoat: { code: 12, aside: 0.04 },
  jacket: { code: 13, aside: 0.05 },
  spacesuit: { code: 14, aside: 0.06 },
};

/** `u_wear.y` (`CompanionFaceShaders`) and `u_shape.w`. */
export const COMPANION_FACEWEAR_CODES: Readonly<Record<CompanionFacewear, number>> = { none: 0, glasses: 1, shades: 2, pixel: 3, monocle: 4, anaglyph: 5, groucho: 6, nose: 7, cyborg: 8, goatee: 9 };
export const COMPANION_EYE_CODES: Readonly<Record<CompanionEyes, number>> = { dots: 0, big: 1, shiny: 2 };

/**
 * The shader shows the body's middle `body` of the way up from the floor to the canvas's top; a body reaching higher or
 * wider is drawn smaller to fit. `headroom` is kept above the highest point for a hop, a stretch and a spring; `sides`
 * is the share of the half width the body at rest may take (the rest is for turning, swaying and squashing); `floor`
 * lifts the floor line off the lower edge. Corners turned to the pointer need more of both (`cornered`), a tip more
 * headroom (`tipped`). Measured over every shape, hat and outfit in every phase and feeling: nothing leaves the frame
 * (at 0.22 headroom hats, tips and tufts did).
 */
export const COMPANION_VIEW = { body: 0.8, headroom: 0.45, sides: 0.78, floor: 0.03, tipped: { headroom: 0.53, floor: 0.03 }, cornered: { headroom: 0.8, floor: 0.2 } } as const;
