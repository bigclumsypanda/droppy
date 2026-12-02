import { SAY_EMOTION_ALIASES, SAY_EMOTIONS } from "@/Application/Agents/Config/PresentationToolConfig";
import type { SayEmotion } from "@/Application/Agents/Types/SayEmotion";

/**
 * The argument may still be streaming (half a word) or be a near word a small model chose ("joyful"): only a known
 * feeling, or a word that plainly means one, counts.
 */
export class SayEmotionReader
{
  static read(value: unknown): SayEmotion | null
  {
    if (typeof value !== "string") {
      return null;
    }

    const word = value.trim().toLowerCase();
    const known = SAY_EMOTIONS.find((emotion) => emotion === word);

    // `Object.hasOwn`: `constructor` is on every object, and is no feeling.
    return known ?? (Object.hasOwn(SAY_EMOTION_ALIASES, word) ? (SAY_EMOTION_ALIASES[word] ?? null) : null);
  }
}
