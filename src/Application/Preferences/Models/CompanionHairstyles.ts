import { COMPANION_EARS, COMPANION_FUR_STYLES, COMPANION_HAIR, COMPANION_HATS, COMPANION_WIGS } from "../Config/SpeechPreferenceConfig";
import type { CompanionHair } from "../Types/CompanionHair";
import type { CompanionHeadwear } from "../Types/CompanionHeadwear";
import type { CompanionShape } from "../Types/CompanionShape";

import { CompanionCoats } from "./CompanionCoats";

/** A drop wears every one; an animal those that are tufts of its fur. */
export class CompanionHairstyles
{
  static of(shape: CompanionShape): readonly Exclude<CompanionHair, "none">[]
  {
    return CompanionCoats.species(shape) === "drop" ? COMPANION_HAIR : COMPANION_FUR_STYLES;
  }

  /** In the order the settings offer it: nothing, the hats, its hairstyles, the wigs, the ears. */
  static headwear(shape: CompanionShape): readonly CompanionHeadwear[]
  {
    return [...COMPANION_HATS, ...CompanionHairstyles.of(shape), ...COMPANION_WIGS, ...COMPANION_EARS];
  }
}
