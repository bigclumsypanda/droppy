import { DEFAULT_COMPANION_LOOK } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";

/** The site's own Droppy, chosen by the owner: a round body in a top hat and a bow tie. */
export const SITE_LOOK: CompanionLook = { ...DEFAULT_COMPANION_LOOK, shape: "round", head: "tophat", outfit: "bowtie" };
