import { COMPANION_EYES, COMPANION_FACEWEAR, COMPANION_OUTFITS, COMPANION_SHAPES, COMPANION_TINTS } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";
import { CompanionCoats } from "@/Application/Preferences/Models/CompanionCoats";
import { CompanionHairstyles } from "@/Application/Preferences/Models/CompanionHairstyles";

import { COMPANION_DICE } from "./Config/CompanionDiceConfig";

/**
 * A drop always gets another color and an animal one of its own coats, so a throw is seen; energy is kept (it is
 * behaviour, not wardrobe).
 */
export class CompanionLookDice
{
  static roll(current: CompanionLook, random: () => number = Math.random): CompanionLook
  {
    const pick = <Option>(options: readonly Option[], fallback: Option): Option => options[Math.min(options.length - 1, Math.floor(random() * options.length))] ?? fallback;
    // The first of a place's choices is nothing: something is worn there only as often as `chance` says.
    const worn = <Option>(options: readonly Option[], nothing: Option, chance: number): Option => (random() < chance ? pick(options.slice(1), nothing) : nothing);
    const shape = pick(COMPANION_SHAPES, current.shape);

    return {
      tint: pick(COMPANION_TINTS.filter((tint) => tint !== current.tint), current.tint),
      shape,
      coat: pick(CompanionCoats.of(shape), current.coat),
      eyes: pick(COMPANION_EYES, current.eyes),
      sparkle: random() < 0.5,
      cheeks: random() < 0.5,
      head: worn(CompanionHairstyles.headwear(shape), "none", COMPANION_DICE.head),
      face: worn(COMPANION_FACEWEAR, "none", COMPANION_DICE.face),
      outfit: worn(COMPANION_OUTFITS, "none", COMPANION_DICE.outfit),
      energy: current.energy,
    };
  }

  static recolor(look: CompanionLook, random: () => number = Math.random): CompanionLook
  {
    const pick = <Option>(options: readonly Option[], fallback: Option): Option => options[Math.min(options.length - 1, Math.floor(random() * options.length))] ?? fallback;

    return { ...look, tint: pick(COMPANION_TINTS, look.tint), coat: pick(CompanionCoats.of(look.shape), look.coat) };
  }
}
