import type { SayEmotion } from "@/Application/Agents/Types/SayEmotion";

import type { CompanionExpression } from "../Interfaces/CompanionExpression";

const REST: CompanionExpression = {
  smile: 1,
  joy: 0,
  slant: 0,
  blush: 1,
  round: 0,
  wink: false,
  eyes: 1,
  roll: 0,
  bounce: 0,
  lid: 0,
  glare: 0,
  flush: 0,
  queasy: 0,
  pale: 0,
  grimace: 0,
  bare: 0,
  shake: 0,
  sway: 0,
  squint: 0,
  chin: 0,
  swell: 0,
  brow: 0,
  raise: 0,
  tears: 0,
  hearts: 0,
  gape: 0,
};

/** Eyebrows show only while a feeling needs them, above any glasses, so the face reads even behind dark ones. */
export const COMPANION_EXPRESSIONS: Readonly<Record<SayEmotion, CompanionExpression>> = {
  neutral: REST,
  happy: { ...REST, smile: 1.45, joy: 0.72, blush: 1.7, bounce: 0.25 },
  excited: { ...REST, smile: 1.6, joy: 0.2, blush: 2, round: 0.25, eyes: 1.16, bounce: 1, raise: 0.45, gape: 0.3 },
  curious: { ...REST, smile: 0.8, slant: -0.1, eyes: 1.14, roll: 0.17, raise: 0.42, brow: 0.12 },
  surprised: { ...REST, smile: 0.3, blush: 1.3, round: 1, eyes: 1.3, raise: 0.9 },
  thoughtful: { ...REST, smile: 0.45, slant: -0.16, blush: 0.8, eyes: 0.8, roll: -0.09, brow: -0.25, raise: -0.1 },
  sorry: { ...REST, smile: -0.75, slant: 0.3, blush: 0.5, eyes: 0.9, roll: 0.05, brow: 0.6, raise: 0.1 },
  playful: { ...REST, smile: 1.4, joy: 0.15, blush: 1.6, wink: true, roll: 0.11, bounce: 0.35 },
  angry: { ...REST, smile: -0.9, slant: -0.2, blush: 0.4, glare: 0.85, lid: 0.1, flush: 0.62, shake: 0.12, brow: -0.85, raise: -0.25 },
  furious: { ...REST, smile: -1, slant: -0.28, blush: 0.2, glare: 1, lid: 0.12, flush: 0.9, bare: 1, shake: 0.55, eyes: 1.05, brow: -1, raise: -0.4 },
  annoyed: { ...REST, smile: -0.25, slant: -0.08, blush: 0.5, glare: 0.35, lid: 0.42, flush: 0.15, roll: -0.12, brow: -0.45, raise: -0.2 },
  disgusted: { ...REST, smile: -0.5, slant: -0.12, blush: 0.4, lid: 0.3, glare: 0.2, queasy: 0.3, grimace: 0.9, eyes: 0.8, roll: 0.14, brow: -0.5 },
  sick: { ...REST, smile: -0.4, slant: 0.18, blush: 0.2, lid: 0.5, queasy: 1, eyes: 0.85, sway: 1, brow: 0.45 },
  scared: { ...REST, smile: -0.45, slant: 0.24, blush: 0.2, round: 0.55, eyes: 1.35, pale: 0.85, shake: 0.4, brow: 0.75, raise: 0.6 },
  bored: { ...REST, smile: 0.1, blush: 0.6, lid: 0.55, roll: -0.07, sway: 0.3, raise: -0.3 },
  confused: { ...REST, smile: 0, slant: 0.12, blush: 0.8, round: 0.18, eyes: 1.16, roll: 0.2, squint: 0.48, grimace: 0.55, brow: 0.35, raise: 0.25 },
  embarrassed: { ...REST, smile: 0.75, slant: 0.2, blush: 2.5, eyes: 0.82, lid: 0.14, flush: 0.14, grimace: 0.4, roll: 0.07, chin: -0.1, swell: -0.045, brow: 0.5 },
  proud: { ...REST, smile: 1.25, joy: 0.92, blush: 1.4, roll: -0.05, chin: 0.13, swell: 0.05, raise: 0.25 },
  nauseous: { ...REST, smile: -0.35, slant: 0.24, blush: 0.2, eyes: 1.06, queasy: 0.7, pale: 0.3, shake: 0.1, sway: 0.4, chin: -0.07, swell: -0.03, brow: 0.55 },
  sly: { ...REST, smile: 0.9, slant: -0.14, blush: 0.9, eyes: 0.9, lid: 0.34, squint: 0.3, grimace: 0.75, roll: 0.09, chin: -0.06, brow: -0.3, raise: 0.1 },
  mocking: { ...REST, smile: 1.5, joy: 0.3, slant: -0.1, blush: 1.2, lid: 0.2, grimace: 0.9, roll: -0.11, chin: 0.09, bounce: 0.3, raise: 0.35 },
  sad: { ...REST, smile: -0.9, slant: 0.34, blush: 0.4, eyes: 0.86, lid: 0.18, roll: 0.06, chin: -0.07, swell: -0.025, brow: 0.8, tears: 0.35 },
  crying: { ...REST, smile: -1, slant: 0.4, blush: 0.9, eyes: 0.55, lid: 0.3, flush: 0.08, shake: 0.18, chin: -0.1, swell: -0.035, brow: 1, raise: 0.15, tears: 1, gape: 0.25 },
  worried: { ...REST, smile: -0.4, slant: 0.22, blush: 0.4, eyes: 1.12, grimace: 0.3, pale: 0.25, shake: 0.06, brow: 0.85, raise: 0.3 },
  loving: { ...REST, smile: 1.5, joy: 0.2, blush: 2.6, hearts: 1, roll: 0.1, bounce: 0.2, sway: 0.25 },
  laughing: { ...REST, smile: 1.7, joy: 1, blush: 2.2, bounce: 0.8, shake: 0.08, chin: 0.06, gape: 0.85, tears: 0.15, raise: 0.3 },
  sleepy: { ...REST, smile: 0.25, blush: 0.9, eyes: 0.6, lid: 0.78, roll: 0.12, sway: 0.35, chin: -0.06, swell: -0.03, raise: -0.15, round: 0.15 },
  determined: { ...REST, smile: 0.5, slant: -0.12, blush: 1, eyes: 1.05, glare: 0.3, chin: 0.05, swell: 0.025, brow: -0.55, raise: -0.1 },
  relieved: { ...REST, smile: 1.2, joy: 0.55, blush: 1.4, lid: 0.25, roll: -0.06, swell: -0.02, brow: 0.35, raise: 0.2 },
};

export const COMPANION_FEELING = Object.freeze({
  /** Per second, exponential. */
  rate: 7,
  /**
   * Seconds a feeling crossfades in (`CompanionMoodBlend`): from calm in `attack`; back to calm in `releaseBase` plus
   * `releaseGain` for a feeling as strong as a full change, so rage cools for seconds and a passing curiosity is gone in
   * a moment; across from one feeling to another, `attack` plus `crossGain` times how strong the old one was times how
   * opposed they are (`CompanionFeeling.apart`), so escalating stays quick and rage turning to joy does not.
   */
  attack: 0.35,
  /**
   * Told to calm down (a line without a feeling, or the words over), it keeps the feeling it shows `holdBase` seconds plus
   * `holdGain` for one as strong as a full change before the release begins: a mood outlasts the sentence that showed it.
   */
  holdBase: 1.5,
  holdGain: 3,
  releaseBase: 0.5,
  releaseGain: 2.3,
  crossGain: 3,
  /**
   * The spring the face's shapes ride to a new feeling: how fast it swings (radians per second) and how soon it
   * settles (1 would not swing past at all). At 0.58 a feature goes about a tenth too far, once.
   */
  springRate: 13,
  springDamping: 0.58,
  /** Per second, exponential: slower than the mouth. */
  tintRate: 3.2,
  /** Seconds the old face is held while the lids come down. */
  coverFor: 0.07,
  /**
   * A change of feeling goes through the body: it ducks, then springs up past its height and settles. How far a
   * full change squashes it, how fast that swings (radians per second) and fades (per second), how much of it the
   * body's height above the floor follows, and how much change is a full one (`CompanionFeeling.change`).
   */
  startle: 0.1,
  startleRate: 17,
  startleFade: 4.5,
  startleLift: 0.4,
  changeFull: 3,
  /** Seconds. */
  winkFor: 0.55,
  /** How high a full bounce lifts the body, and how many times a second. */
  bounceLift: 0.05,
  bounceRate: 2.6,
  /** How far a full tremble turns and lifts the body, in radians and body units. */
  shakeTurn: 0.07,
  shakeLift: 0.012,
  /** How far a full sway tilts the head (radians), and how many times a second it goes and comes back. */
  swayRoll: 0.16,
  swayRate: 0.45,
  /** Seconds after its last word. */
  linger: 1.4,
});
