import { COMPANION_EYES, COMPANION_FACEWEAR, COMPANION_OUTFITS, COMPANION_SHAPES, COMPANION_TINTS } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";
import { CompanionCoats } from "@/Application/Preferences/Models/CompanionCoats";
import { CompanionHairstyles } from "@/Application/Preferences/Models/CompanionHairstyles";

/**
 * A tile wears its own choice and nothing else with a shape, so the tiles need one shader program per thing on the
 * head and per outfit, never one per combination.
 */
export class CompanionTileLooks
{
  static of(look: CompanionLook, choice: Partial<CompanionLook>): CompanionLook
  {
    const tried: CompanionLook = { ...look, head: "none", outfit: "none", ...choice };

    return choice.shape === undefined ? tried : CompanionCoats.reshaped(tried, choice.shape);
  }

  static wardrobe(look: CompanionLook): readonly CompanionLook[]
  {
    const coats = CompanionCoats.of(look.shape);

    const tabs: readonly (readonly Partial<CompanionLook>[])[] = [
      COMPANION_SHAPES.map((shape) => ({ shape })),
      coats.length === 0 ? COMPANION_TINTS.map((tint) => ({ tint })) : coats.map((coat) => ({ coat })),
      [...COMPANION_EYES.map((eyes) => ({ eyes })), { sparkle: true }, { cheeks: true }, ...COMPANION_FACEWEAR.map((face) => ({ face }))],
      CompanionHairstyles.headwear(look.shape).map((head) => ({ head })),
      COMPANION_OUTFITS.map((outfit) => ({ outfit })),
    ];

    return tabs.flatMap((choices) => choices.map((choice) => CompanionTileLooks.of(look, choice)));
  }
}
