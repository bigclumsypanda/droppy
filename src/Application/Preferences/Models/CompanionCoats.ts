import { COMPANION_ANIMALS, COMPANION_COATS } from "../Config/CompanionAnimalConfig";
import type { CompanionLook } from "../Interfaces/CompanionLook";
import type { CompanionCoat } from "../Types/CompanionCoat";
import type { CompanionShape } from "../Types/CompanionShape";
import type { CompanionSpecies } from "../Types/CompanionSpecies";

/** The one place a coat is matched to its animal. */
export class CompanionCoats
{
  static species(shape: CompanionShape): CompanionSpecies
  {
    return COMPANION_ANIMALS[shape]?.species ?? "drop";
  }

  /** None for a drop. */
  static of(shape: CompanionShape): readonly CompanionCoat[]
  {
    const animal = COMPANION_ANIMALS[shape];

    return animal === undefined ? [] : COMPANION_COATS[animal.species];
  }

  /** The look's own where its animal comes in it, else its build's own; null for a drop. */
  static worn(look: Pick<CompanionLook, "shape" | "coat">): CompanionCoat | null
  {
    const animal = COMPANION_ANIMALS[look.shape];

    if (animal === undefined) {
      return null;
    }

    return COMPANION_COATS[animal.species].includes(look.coat) ? look.coat : animal.coat;
  }

  /** A coat the new animal does not come in becomes that build's own, so what is kept is what is shown. */
  static reshaped(look: CompanionLook, shape: CompanionShape): CompanionLook
  {
    const coat = CompanionCoats.worn({ shape, coat: look.coat });

    return { ...look, shape, coat: coat ?? look.coat };
  }
}
