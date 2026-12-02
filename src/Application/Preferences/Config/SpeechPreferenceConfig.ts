import { RuntimePlatform } from "@/Shared/Lib/Models/RuntimePlatform";

import type { CompanionLook } from "../Interfaces/CompanionLook";
import type { SpeechPreference } from "../Interfaces/SpeechPreference";
import type { CompanionBubble } from "../Types/CompanionBubble";
import type { CompanionEyes } from "../Types/CompanionEyes";
import type { CompanionFacewear } from "../Types/CompanionFacewear";
import type { CompanionHair } from "../Types/CompanionHair";
import type { CompanionHat } from "../Types/CompanionHat";
import type { CompanionHeadwear } from "../Types/CompanionHeadwear";
import type { CompanionOutfit } from "../Types/CompanionOutfit";
import type { CompanionShape } from "../Types/CompanionShape";
import type { CompanionTint } from "../Types/CompanionTint";

import { DEFAULT_LAUNCHER_PREFERENCE, OBSERVER_SECONDS } from "./LauncherPreferenceConfig";
import { DEFAULT_OBSERVER_PREFERENCE } from "./ObserverPreferenceConfig";
import { VOICE_EFFECT_STRENGTH } from "./VoiceEffectConfig";

/** A look kept before one of these could be chosen reads that part from here. */
export const DEFAULT_COMPANION_LOOK: CompanionLook = {
  tint: "theme",
  shape: "drop",
  coat: "ginger",
  eyes: "dots",
  sparkle: false,
  cheeks: false,
  head: "none",
  face: "none",
  outfit: "none",
  energy: 0.5,
};

/** In the order the settings offer them. */
export const COMPANION_TINTS: readonly CompanionTint[] = ["theme", "rain", "lagoon", "mint", "sunset", "coral", "rose", "lilac", "grape", "gold", "peach", "swamp", "ink", "glass", "rainbow"];

/** The drops, then the animals (`COMPANION_ANIMALS`), in the order the settings offer them. */
export const COMPANION_DROPS: readonly CompanionShape[] = ["drop", "round", "tall", "jelly", "cube", "trapezoid", "star"];
export const COMPANION_SHAPES: readonly CompanionShape[] = [
  ...COMPANION_DROPS,
  "kitten",
  "chonk",
  "lynx",
  "rat",
  "mouse",
  "dumbo",
  "puppy",
  "shiba",
  "pug",
  "hamster",
  "dwarf",
  "stuffed",
  "panda",
  "cub",
  "owl",
  "horned",
  "owlet",
];
export const COMPANION_EYES: readonly CompanionEyes[] = ["dots", "big", "shiny"];

/**
 * In the order the settings offer them; the first of each is nothing. The head holds one thing, a hat or a hairstyle
 * (`COMPANION_HEADWEAR`).
 */
export const COMPANION_HATS: readonly CompanionHat[] = [
  "none",
  "leaf",
  "bow",
  "flower",
  "cap",
  "beanie",
  "party",
  "crown",
  "tophat",
  "fedora",
  "derby",
  "cowboy",
  "chef",
  "propeller",
  "cone",
  "tinfoil",
  "tricorn",
];
export const COMPANION_HAIR: readonly Exclude<CompanionHair, "none">[] = ["curl", "tuft", "bangs", "ponytail"];
/** A ponytail is a drop's; on an animal it would only be a lump. */
export const COMPANION_FUR_STYLES: readonly Exclude<CompanionHair, "none">[] = ["curl", "tuft", "bangs"];
/** A hat that looks like hair: offered with the hairstyles. */
export const COMPANION_WIGS: readonly CompanionHat[] = ["clown"];
/** Ears worn on the head, offered on the Face tab: the Head tab's programs fill one canvas already. */
export const COMPANION_EARS: readonly CompanionHat[] = ["elfears", "ogreears"];
export const COMPANION_HEADWEAR: readonly CompanionHeadwear[] = [...COMPANION_HATS, ...COMPANION_HAIR, ...COMPANION_WIGS, ...COMPANION_EARS];
export const COMPANION_FACEWEAR: readonly CompanionFacewear[] = ["none", "glasses", "shades", "pixel", "monocle", "anaglyph", "groucho", "nose", "goatee", "cyborg"];
export const COMPANION_OUTFITS: readonly CompanionOutfit[] = [
  "none",
  "scarf",
  "bowtie",
  "cape",
  "headphones",
  "chain",
  "tuxedo",
  "hoodie",
  "bandana",
  "lei",
  "ruff",
  "robe",
  "labcoat",
  "jacket",
  "spacesuit",
];

/** Never so see-through that they are lost. */
export const OPACITY_RANGE = { min: 0.2, max: 1, step: 0.05 } as const;

export const COMPANION_BUBBLES: readonly CompanionBubble[] = ["pixel", "soft", "glass"];

/** Characters. */
export const PERSONA_LIMITS = { name: 40, instructions: 8000 } as const;

export const SPEECH_SPEED = { min: 0.6, max: 1.6, step: 0.05 } as const;

/** 0: never. */
export const LISTEN_TIMEOUT_MINUTES: readonly number[] = [0, 1, 2, 5, 10, 15, 30];

/** Percent of the normal size (`overlay::SIZES`). */
export const DROPPY_SIZES: readonly number[] = [75, 100, 130, 160];

export const DETECT_LANGUAGE = "auto";

export const DEFAULT_VOICES = { female: "supertonic-3:0", male: "supertonic-3:6" } as const;

/**
 * On a Mac, Parakeet: a Mac's CPU is slow at Whisper (an M1 hears a 6 s phrase in 3.7 s with Whisper turbo, in
 * 0.55 s with Parakeet).
 */
export const DEFAULT_RECOGNIZER_ID = RuntimePlatform.isMac() ? "parakeet-v3" : "whisper-turbo";

export const DEFAULT_SPEECH_PREFERENCE: SpeechPreference = {
  recognizerId: DEFAULT_RECOGNIZER_ID,
  recognitionLanguage: DETECT_LANGUAGE,
  voiceId: DEFAULT_VOICES.female,
  speed: 1,
  volume: 1,
  effect: "none",
  effectStrength: VOICE_EFFECT_STRENGTH.default,
  autoListen: false,
  bargeIn: true,
  listenTimeoutMinutes: 5,
  sendAudioToModel: false,
  look: DEFAULT_COMPANION_LOOK,
  name: "Droppy",
  instructions: "",
  companionPreset: null,
  bubble: "pixel",
  opacity: 1,
  bubbleOpacity: 0.8,
  nameTag: true,
  captions: true,
  captionOpacity: 0.92,
  inputDevice: "",
  outputDevice: "",
  floating: false,
  droppyPinned: false,
  droppySize: 100,
  droppyRecorded: true,
  listeningOn: true,
  speakingOn: true,
  acpOn: false,
  acpAgent: "",
  launcher: DEFAULT_LAUNCHER_PREFERENCE,
  observerSeconds: OBSERVER_SECONDS.default,
  observer: DEFAULT_OBSERVER_PREFERENCE,
  interactions: { tripleClick: true, moved: true, shaken: true, resized: true },
  skillsOff: [],
};
