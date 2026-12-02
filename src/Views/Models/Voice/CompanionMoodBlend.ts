import type { SayEmotion } from "@/Application/Agents/Types/SayEmotion";

import { CompanionFeeling } from "./CompanionFeeling";
import { COMPANION_EXPRESSIONS, COMPANION_FEELING } from "./Config/CompanionExpressionConfig";
import type { CompanionExpression } from "./Interfaces/CompanionExpression";
import type { CompanionExpressionNumber as Numeric } from "./Types/CompanionExpressionNumber";

/**
 * Feelings crossfade as game animations do: at each change the face it was going to is taken as it is and eased (in
 * and out) into the new one, over a time the change sets. From calm a feeling comes quickly; back to calm a feeling
 * goes the slower the stronger it was; across to a far feeling (rage to joy) it goes slowly, as the old one has to
 * cool on the way. A change in the middle of a crossfade starts from wherever it was, so nothing jumps.
 */
export class CompanionMoodBlend
{
  private from: CompanionExpression = COMPANION_EXPRESSIONS.neutral;
  private toward: SayEmotion = "neutral";
  private lasts = 0;
  private done = 1;
  /** Seconds it has been told to calm down while it still holds its feeling. */
  private calmFor = 0;

  step(delta: number, shown: SayEmotion): CompanionExpression
  {
    // A line said without a feeling, or the end of its words, is no new feeling: it keeps the one it shows a while.
    this.calmFor = shown === "neutral" ? this.calmFor + delta : 0;

    const holding = shown === "neutral" && this.toward !== "neutral" && this.calmFor < CompanionMoodBlend.hold(this.toward);

    if (shown !== this.toward && !holding) {
      this.from = this.face();
      this.lasts = CompanionMoodBlend.duration(this.from, shown);
      this.toward = shown;
      this.done = 0;
    }

    this.done = Math.min(1, this.done + delta / Math.max(0.001, this.lasts));

    return this.face();
  }

  /** Seconds a feeling is kept after the words that carried it, before it starts to fade. */
  static hold(emotion: SayEmotion): number
  {
    return COMPANION_FEELING.holdBase + COMPANION_FEELING.holdGain * CompanionFeeling.change(COMPANION_EXPRESSIONS.neutral, COMPANION_EXPRESSIONS[emotion]);
  }

  /** Seconds a crossfade from a face to a feeling takes. */
  static duration(from: CompanionExpression, to: SayEmotion): number
  {
    const strength = CompanionFeeling.change(COMPANION_EXPRESSIONS.neutral, from);

    if (to === "neutral") {
      return COMPANION_FEELING.releaseBase + COMPANION_FEELING.releaseGain * strength;
    }

    return COMPANION_FEELING.attack + COMPANION_FEELING.crossGain * strength * CompanionFeeling.apart(from, COMPANION_EXPRESSIONS[to]);
  }

  private face(): CompanionExpression
  {
    const to = COMPANION_EXPRESSIONS[this.toward];
    const share = this.done * this.done * (3 - 2 * this.done);
    const keys = (Object.keys(to) as (keyof CompanionExpression)[]).filter((key): key is Numeric => key !== "wink");
    const face = {} as Record<Numeric, number>;

    for (const key of keys) {
      face[key] = this.from[key] + (to[key] - this.from[key]) * share;
    }

    return { ...face, wink: to.wink };
  }
}
