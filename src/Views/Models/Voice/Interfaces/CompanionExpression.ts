export interface CompanionExpression
{
  /** The mouth's curve: 1 its resting smile, more a wide smile, below zero a frown. */
  readonly smile: number;
  /** How far the eyes close into smiling arcs, 0..1. */
  readonly joy: number;
  /** How far the eyes slant, in radians: outer corners down (sad) when positive, inner corners down (intent) when negative. */
  readonly slant: number;
  /** The cheeks' color, 1 at rest. */
  readonly blush: number;
  /** How far the mouth rounds into an "o", 0..1. */
  readonly round: number;
  /** Whether it winks as the feeling comes. */
  readonly wink: boolean;
  /** The eyes' opening, as a multiple of the phase's own. */
  readonly eyes: number;
  /** A tilt of the head added to the phase's own, in radians. */
  readonly roll: number;
  /** How much it bounces, 0..1. */
  readonly bounce: number;
  /** How far heavy upper lids come down over the eyes (bored, sick), 0..1. */
  readonly lid: number;
  /** How far the upper lids come down at the nose, a glare (angry), 0..1. */
  readonly glare: number;
  /** A red rush over the body (anger), 0..1. */
  readonly flush: number;
  /** A green, queasy cast and a wavering mouth (nausea), 0..1. */
  readonly queasy: number;
  /** How far the color drains from the body (fear), 0..1. */
  readonly pale: number;
  /** How far one corner of the mouth pulls up (disgust), -1..1. */
  readonly grimace: number;
  /** How far the mouth opens on clenched teeth (fury), 0..1. */
  readonly bare: number;
  /** How hard it trembles (rage, fear), 0..1. */
  readonly shake: number;
  /** How far it sways slowly from side to side (nausea, boredom), 0..1. */
  readonly sway: number;
  /** How far one eye is held narrowed, the eye a wink shuts (doubt, cunning), 0..1. */
  readonly squint: number;
  /** How far the head tips back (pride) or bows (shame), added to where it looks, in radians: back when positive. */
  readonly chin: number;
  /** How far the body draws itself up (pride) or shrinks (shame), added to its stretch. */
  readonly swell: number;
  /** The eyebrows' tilt: inner ends up (worry, sadness) when positive, knitted down (anger) when negative, -1..1. They show only while they say something. */
  readonly brow: number;
  /** How far the eyebrows are raised (surprise) or lowered (doubt), -1..1. */
  readonly raise: number;
  /** Tears welling and running from the eyes (sadness, crying, laughing until it cries), 0..1. */
  readonly tears: number;
  /** Eyes turned into hearts (love), 0..1. */
  readonly hearts: number;
  /** How wide the mouth opens of itself, smiling (laughter) or not, 0..1; the voice opens it further. */
  readonly gape: number;
}
