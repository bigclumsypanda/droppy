import { COMPANION_HANDLING_FACES, COMPANION_TOUCH_MOODS, COMPANION_TOUCH_REST } from "./Config/CompanionHandlingConfig";
import type { CompanionExpression } from "./Interfaces/CompanionExpression";
import type { CompanionTouchFace } from "./Interfaces/CompanionTouchFace";
import type { CompanionTouchMood } from "./Interfaces/CompanionTouchMood";
import type { CompanionTouchFeature as Feature } from "./Types/CompanionTouchFeature";

export class CompanionTouchFaces
{
  /** The state's face, the first surprise of being carried giving way to riding, with the moods over it. */
  static of(mood: CompanionTouchMood): CompanionTouchFace
  {
    const surprise = mood.state === "carried" ? 1 - mood.riding : 1;

    const layers: readonly (readonly [Partial<CompanionTouchFace>, number])[] = [
      [COMPANION_HANDLING_FACES[mood.state], surprise],
      [COMPANION_TOUCH_MOODS.riding, mood.state === "carried" ? mood.riding : 0],
      [COMPANION_TOUCH_MOODS.rushing, mood.rushing],
      [COMPANION_TOUCH_MOODS.tickled, mood.tickled],
      [COMPANION_TOUCH_MOODS.flustered, mood.flustered],
      [COMPANION_TOUCH_MOODS.dizzy, mood.dizzy],
    ];

    const face: Record<Feature, number> = { ...COMPANION_TOUCH_REST };

    for (const [layer, amount] of layers) {
      CompanionTouchFaces.add(face, layer, amount);
    }

    return face;
  }

  /** A feeling's face with the hands' laid over it. */
  static over(expression: CompanionExpression, touch: CompanionTouchFace | undefined): CompanionExpression
  {
    if (touch === undefined) {
      return expression;
    }

    const face: Record<Feature, number> = { ...COMPANION_TOUCH_REST };

    for (const key of Object.keys(face) as Feature[]) {
      face[key] = expression[key] + touch[key];
    }

    return { ...expression, ...face };
  }

  /** Each feature eased toward the target. */
  static toward(from: CompanionTouchFace, to: CompanionTouchFace, ease: number): CompanionTouchFace
  {
    const face: Record<Feature, number> = { ...from };

    for (const key of Object.keys(face) as Feature[]) {
      face[key] += (to[key] - from[key]) * ease;
    }

    return face;
  }

  static near(face: CompanionTouchFace, target: CompanionTouchFace): boolean
  {
    return (Object.keys(face) as Feature[]).every((key) => Math.abs(face[key] - target[key]) < 0.002);
  }

  private static add(face: Record<Feature, number>, layer: Partial<CompanionTouchFace>, amount: number): void
  {
    if (amount <= 0) {
      return;
    }

    for (const key of Object.keys(layer) as Feature[]) {
      face[key] += (layer[key] ?? 0) * amount;
    }
  }
}
