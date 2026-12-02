import type { CompanionTouchFace } from "../Interfaces/CompanionTouchFace";
import type { CompanionHandlingState } from "../Types/CompanionHandlingState";

export const COMPANION_TOUCH_REST: CompanionTouchFace = {
  eyes: 0,
  smile: 0,
  joy: 0,
  round: 0,
  raise: 0,
  brow: 0,
  blush: 0,
  lid: 0,
  queasy: 0,
  sway: 0,
  gape: 0,
  bounce: 0,
};

/**
 * How each state of the user's hands shows on the face, over whatever it feels: small, so it reads as noticing, not as a
 * feeling of its own. Taken up at `COMPANION_HANDLING.faceRate`.
 */
export const COMPANION_HANDLING_FACES = {
  free: {},
  noticed: { eyes: 0.06, raise: 0.18, smile: 0.12, blush: 0.15 },
  pressed: { eyes: -0.22, smile: 0.15, blush: 0.25, raise: 0.1 },
  // The first moment off the floor: a small "o", brows up.
  carried: { eyes: 0.1, round: 0.3, raise: 0.35, brow: 0.15, smile: -0.25, blush: 0.2 },
  shaken: { eyes: -0.3, round: 0.45, gape: 0.2, brow: 0.55, raise: 0.25, smile: -0.7, blush: 0.35 },
  landing: { smile: 0.2, eyes: -0.08, raise: -0.05, blush: 0.1 },
} satisfies Record<CompanionHandlingState, Partial<CompanionTouchFace>>;

/** Faces laid over the state's by how much of each there is (0..1). */
export const COMPANION_TOUCH_MOODS = {
  /** Carried a while without fuss, it enjoys the ride. */
  riding: { eyes: 0.05, round: 0.1, raise: 0.15, smile: 0.15, blush: 0.2, joy: 0.15 },
  /** Carried fast. */
  rushing: { eyes: 0.12, round: 0.2, raise: 0.15 },
  /** Quick clicks tickle: eyes closed in smiling arcs, a giggle. */
  tickled: { joy: 1, smile: 0.5, blush: 0.8, gape: 0.35, bounce: 0.35 },
  /** Many more of them: enough. */
  flustered: { brow: -0.4, smile: -0.55, lid: 0.2, joy: -0.45 },
  /** After a shake: the head goes round, a little green. */
  dizzy: { queasy: 0.3, lid: 0.3, smile: -0.35, brow: 0.35, round: 0.2, sway: 0.9 },
} satisfies Record<string, Partial<CompanionTouchFace>>;

export const COMPANION_HANDLING = Object.freeze({
  /** Per second, exponential: how fast the face takes what the hands do. */
  faceRate: 6,
  /** Seconds carried before the first surprise gives way to riding. */
  ridingAfter: 1.2,
  /** Orb sizes a second at which it rushes all the way. */
  rushingSpeed: 6,
  /** Seconds a landing lasts. */
  landFor: 0.6,
  /** Seconds between taps of one series (as `DROPPY_TAP_GAP`). */
  tapGap: 0.45,
  /** How much tickle each tap after the first adds, and its fade (seconds to a third). */
  tickle: 0.4,
  tickleFade: 1.1,
  /** Taps of one series after which it is flustered, how much each more adds, and its fade. */
  flusterFrom: 6,
  fluster: 0.3,
  flusterFade: 2.2,
  /** Seconds the head goes round after a shake. */
  dizzyFor: 2.8,
  /** How far and how fast its eyes go round while dizzy (gaze units, radians a second). */
  dizzyGaze: 0.65,
  dizzyTurn: 7,
  /** A told velocity older than this many seconds is taken as standing still. */
  staleAfter: 0.08,
  /** Per second, exponential: how fast the felt velocity follows the told one (a hand's motion is noisy). */
  velocityRate: 22,
  /** Back and forth this fast (orb sizes a second) and this often within `shakeWithin` seconds is a shake; calm this long ends it. */
  shakeSpeed: 3.5,
  shakeTurns: 3,
  shakeWithin: 1.2,
  shakeCalm: 0.45,
  /** Where it looks while carried: the way it goes (gaze per orb size a second), a little up toward the hand. */
  carriedLook: 0.12,
  carriedUp: 0.25,
  /** Squash: held this far down while pressed; kicks (per second) as a press comes, a tap lets go, it is lifted and lands; hanging stretched. */
  pressDepth: 0.07,
  pressKick: -1.6,
  tapKick: 3.2,
  liftKick: 0.9,
  landKick: -1.7,
  hang: 0.035,
  /** Wobble: a tap tips it away from the side it is tapped on (radians a second). */
  wobbleKick: 2.2,
  squash: { rate: 21, damping: 0.3, most: 0.13 },
  wobble: { rate: 15, damping: 0.28, most: 0.16 },
  /**
   * The swing it hangs on: how fast it swings back (radians a second), how soon it settles, at most how far (about 15°).
   * The hand's acceleration across (orb sizes a second squared) pushes it by `pull`; the air it is carried through holds it
   * back by `air` per orb size a second, so at a steady 3 it trails by about 0.1 radians.
   */
  swing: { rate: 7, damping: 0.32, most: 0.26 },
  pull: 0.3,
  air: 1.6,
  /** Where its body's middle is in its square (the view keeps room above for the hop and the hat), and how far round it the pointer is over it. */
  middle: { x: 0.5, y: 0.56 },
  reach: 0.4,
});
