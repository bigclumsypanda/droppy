import type { CompanionCoat } from "../Types/CompanionCoat";
import type { CompanionShape } from "../Types/CompanionShape";
import type { CompanionSpecies } from "../Types/CompanionSpecies";

/** In the order the settings offer them. */
export const COMPANION_ANIMAL_SPECIES: readonly Exclude<CompanionSpecies, "drop">[] = ["cat", "rat", "dog", "hamster", "panda", "owl"];

export const COMPANION_ANIMALS: Readonly<Partial<Record<CompanionShape, { readonly species: Exclude<CompanionSpecies, "drop">; readonly coat: CompanionCoat }>>> = {
  kitten: { species: "cat", coat: "ginger" },
  chonk: { species: "cat", coat: "tabby" },
  lynx: { species: "cat", coat: "lynx" },
  rat: { species: "rat", coat: "agouti" },
  mouse: { species: "rat", coat: "albino" },
  dumbo: { species: "rat", coat: "hooded" },
  puppy: { species: "dog", coat: "beagle" },
  shiba: { species: "dog", coat: "shiba" },
  pug: { species: "dog", coat: "fawn" },
  hamster: { species: "hamster", coat: "syrian" },
  dwarf: { species: "hamster", coat: "winter" },
  stuffed: { species: "hamster", coat: "robo" },
  panda: { species: "panda", coat: "giant" },
  cub: { species: "panda", coat: "giant" },
  owl: { species: "owl", coat: "barn" },
  horned: { species: "owl", coat: "eagle" },
  owlet: { species: "owl", coat: "little" },
};

/** In the order the settings offer them. */
export const COMPANION_COATS: Readonly<Record<Exclude<CompanionSpecies, "drop">, readonly CompanionCoat[]>> = {
  cat: ["ginger", "tabby", "tuxedo", "siamese", "calico", "grumpy", "lynx"],
  rat: ["agouti", "hooded", "albino", "berkshire"],
  dog: ["shiba", "golden", "beagle", "dalmatian", "husky", "fawn"],
  hamster: ["syrian", "winter", "robo", "piebald"],
  panda: ["giant", "qinling"],
  owl: ["barn", "snowy", "eagle", "little"],
};
