/*
 * What the site offers to try on, from the app's own lists. The pieces made for the parody characters (their ears, hats,
 * clothes, the cyborg eye, the goatee, the peach and swamp tints) and meme names are left out.
 */
import { SAY_EMOTIONS } from "@/Application/Agents/Config/PresentationToolConfig";
import { COMPANION_DROPS, COMPANION_FACEWEAR, COMPANION_HAIR, COMPANION_HATS, COMPANION_OUTFITS, COMPANION_TINTS } from "@/Application/Preferences/Config/SpeechPreferenceConfig";

export { SAY_EMOTIONS };

const LEFT_OUT = new Set<string>(["tricorn", "elfears", "ogreears", "robe", "labcoat", "jacket", "spacesuit", "cyborg", "goatee", "peach", "swamp", "groucho", "clown"]);

/** The app's own labels (src/Views/Translations/Locales/en/voice.json, the `look` block). */
const LABELS: Record<string, string> = {
  drop: "Drop",
  round: "Round",
  tall: "Tall drop",
  jelly: "Jelly",
  cube: "Cube",
  trapezoid: "Trapezoid",
  star: "Star",
  kitten: "Kitten",
  chonk: "Chonky cat",
  lynx: "Lynx",
  rat: "Rat",
  mouse: "Mouse",
  dumbo: "Dumbo rat",
  puppy: "Puppy",
  shiba: "Shiba",
  pug: "Pug",
  hamster: "Syrian",
  dwarf: "Dwarf",
  stuffed: "Full cheeks",
  panda: "Panda",
  cub: "Cub",
  owl: "Barn owl",
  horned: "Horned owl",
  owlet: "Owlet",
  theme: "Color theme",
  rain: "Rain",
  lagoon: "Lagoon",
  mint: "Mint",
  sunset: "Sunset",
  coral: "Coral",
  rose: "Rose",
  lilac: "Lilac",
  grape: "Grape",
  gold: "Gold",
  ink: "Night ink",
  glass: "Glass",
  rainbow: "Rainbow",
  none: "None",
  glasses: "Glasses",
  shades: "Sunglasses",
  pixel: "Pixel shades",
  monocle: "Monocle",
  anaglyph: "3D glasses",
  nose: "Clown nose",
  leaf: "Leaf",
  bow: "Bow",
  flower: "Flower",
  cap: "Cap",
  beanie: "Beanie",
  party: "Party hat",
  crown: "Crown",
  tophat: "Top hat",
  fedora: "Fedora",
  derby: "Derby",
  cowboy: "Cowboy hat",
  chef: "Chef’s hat",
  propeller: "Propeller cap",
  cone: "Traffic cone",
  tinfoil: "Tinfoil hat",
  curl: "Curl",
  tuft: "Tuft",
  bangs: "Bangs",
  ponytail: "Ponytail",
  scarf: "Scarf",
  bowtie: "Bow tie",
  cape: "Cape",
  headphones: "Headphones",
  chain: "Gold chain",
  tuxedo: "Tuxedo",
  hoodie: "Hoodie",
  bandana: "Bandana",
  lei: "Lei",
  ruff: "Clown ruff",
  dots: "Dots",
  big: "Big",
  shiny: "Shiny",
};

export const label = (id: string): string => LABELS[id] ?? id.charAt(0).toUpperCase() + id.slice(1);

const keep = <T extends string>(list: readonly T[]): T[] => list.filter((id) => !LEFT_OUT.has(id));

export interface Group
{
  readonly title: string;
  readonly key: "feel" | "shape" | "tint" | "eyes" | "face" | "head" | "outfit";
  readonly options: readonly string[];
}

export const WARDROBE: Record<string, readonly Group[]> = {
  feel: [{ title: "Feeling", key: "feel", options: SAY_EMOTIONS }],
  body: [
    { title: "Drops", key: "shape", options: keep(COMPANION_DROPS) },
    { title: "Cats", key: "shape", options: ["kitten", "chonk", "lynx"] },
    { title: "Rats and mice", key: "shape", options: ["rat", "mouse", "dumbo"] },
    { title: "Dogs", key: "shape", options: ["puppy", "shiba", "pug"] },
    { title: "Hamsters", key: "shape", options: ["hamster", "dwarf", "stuffed"] },
    { title: "Pandas", key: "shape", options: ["panda", "cub"] },
    { title: "Owls", key: "shape", options: ["owl", "horned", "owlet"] },
  ],
  color: [{ title: "Color of a drop", key: "tint", options: keep(COMPANION_TINTS) }, { title: "Eyes", key: "eyes", options: ["dots", "big", "shiny"] }],
  face: [{ title: "On the face", key: "face", options: keep(COMPANION_FACEWEAR) }],
  head: [{ title: "Hats", key: "head", options: keep(COMPANION_HATS) }, { title: "Hairstyles", key: "head", options: keep(COMPANION_HAIR) }],
  outfit: [{ title: "Below the face", key: "outfit", options: keep(COMPANION_OUTFITS) }],
};
