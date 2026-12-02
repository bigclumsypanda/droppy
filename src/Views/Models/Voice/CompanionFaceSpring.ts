import { COMPANION_FEELING } from "./Config/CompanionExpressionConfig";
import type { CompanionExpression } from "./Interfaces/CompanionExpression";
import type { CompanionSprungFeature } from "./Types/CompanionSprungFeature";

/**
 * Shapes are on a spring (they swing a little past and settle); colors follow more slowly. The spring is solved
 * exactly for the step, so a long frame cannot throw it.
 */
export class CompanionFaceSpring
{
  private readonly speed: Record<CompanionSprungFeature, number> = {
    smile: 0,
    joy: 0,
    slant: 0,
    round: 0,
    eyes: 0,
    roll: 0,
    lid: 0,
    glare: 0,
    grimace: 0,
    bare: 0,
    squint: 0,
    chin: 0,
    swell: 0,
    brow: 0,
    raise: 0,
    gape: 0,
  };

  /** A wink is the target's at once. */
  step(from: CompanionExpression, to: CompanionExpression, delta: number): CompanionExpression
  {
    const sprung = (key: CompanionSprungFeature): number => this.swing(key, from[key], to[key], delta);
    const tint = 1 - Math.exp(-delta * COMPANION_FEELING.tintRate);
    const ease = 1 - Math.exp(-delta * COMPANION_FEELING.rate);

    return {
      smile: sprung("smile"),
      joy: sprung("joy"),
      slant: sprung("slant"),
      blush: from.blush + (to.blush - from.blush) * tint,
      round: sprung("round"),
      wink: to.wink,
      eyes: sprung("eyes"),
      roll: sprung("roll"),
      bounce: from.bounce + (to.bounce - from.bounce) * ease,
      lid: sprung("lid"),
      glare: sprung("glare"),
      flush: from.flush + (to.flush - from.flush) * tint,
      queasy: from.queasy + (to.queasy - from.queasy) * tint,
      pale: from.pale + (to.pale - from.pale) * tint,
      grimace: sprung("grimace"),
      bare: sprung("bare"),
      shake: from.shake + (to.shake - from.shake) * ease,
      sway: from.sway + (to.sway - from.sway) * ease,
      squint: sprung("squint"),
      chin: sprung("chin"),
      swell: sprung("swell"),
      brow: sprung("brow"),
      raise: sprung("raise"),
      tears: from.tears + (to.tears - from.tears) * tint,
      hearts: from.hearts + (to.hearts - from.hearts) * ease,
      gape: sprung("gape"),
    };
  }

  /** Underdamped, moved by its closed form; keeps the feature's speed for the next step. */
  private swing(key: CompanionSprungFeature, from: number, to: number, delta: number): number
  {
    const decay = COMPANION_FEELING.springRate * COMPANION_FEELING.springDamping;
    const beat = COMPANION_FEELING.springRate * Math.sqrt(1 - COMPANION_FEELING.springDamping ** 2);
    const offset = from - to;
    const lead = (this.speed[key] + decay * offset) / beat;
    const fade = Math.exp(-decay * delta);
    const cos = Math.cos(beat * delta);
    const sin = Math.sin(beat * delta);

    this.speed[key] = fade * ((lead * beat - decay * offset) * cos - (offset * beat + decay * lead) * sin);

    return to + fade * (offset * cos + lead * sin);
  }
}
