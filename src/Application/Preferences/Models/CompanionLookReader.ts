import { COMPANION_COATS } from "../Config/CompanionAnimalConfig";
import { COMPANION_EYES, COMPANION_FACEWEAR, COMPANION_HEADWEAR, COMPANION_OUTFITS, COMPANION_SHAPES, COMPANION_TINTS, DEFAULT_COMPANION_LOOK } from "../Config/SpeechPreferenceConfig";
import type { CompanionLook } from "../Interfaces/CompanionLook";
import type { CompanionHeadwear } from "../Types/CompanionHeadwear";

/** Every unknown part reads as the default look. A look kept with both a hat and a hairstyle keeps its hat. */
export class CompanionLookReader
{
  static read(value: unknown): CompanionLook
  {
    if (typeof value !== "object" || value === null) {
      return DEFAULT_COMPANION_LOOK;
    }

    const record = value as Readonly<Record<string, unknown>>;
    const known = <Option extends string>(options: readonly Option[], stored: unknown): Option | undefined => options.find((option) => option === stored);
    const energy = record["energy"];

    return {
      tint: known(COMPANION_TINTS, record["tint"]) ?? DEFAULT_COMPANION_LOOK.tint,
      shape: known(COMPANION_SHAPES, record["shape"]) ?? DEFAULT_COMPANION_LOOK.shape,
      coat: known(Object.values(COMPANION_COATS).flat(), record["coat"]) ?? DEFAULT_COMPANION_LOOK.coat,
      eyes: known(COMPANION_EYES, record["eyes"]) ?? DEFAULT_COMPANION_LOOK.eyes,
      sparkle: record["sparkle"] === true,
      cheeks: record["cheeks"] === true,
      head: CompanionLookReader.head(record, known),
      face: known(COMPANION_FACEWEAR, record["face"]) ?? DEFAULT_COMPANION_LOOK.face,
      outfit: known(COMPANION_OUTFITS, record["outfit"]) ?? DEFAULT_COMPANION_LOOK.outfit,
      energy: typeof energy === "number" && Number.isFinite(energy) ? Math.min(1, Math.max(0, energy)) : DEFAULT_COMPANION_LOOK.energy,
    };
  }

  private static head(record: Readonly<Record<string, unknown>>, known: (options: readonly CompanionHeadwear[], stored: unknown) => CompanionHeadwear | undefined): CompanionHeadwear
  {
    const head = known(COMPANION_HEADWEAR, record["head"]);

    if (head !== undefined) {
      return head;
    }

    const hat = known(COMPANION_HEADWEAR, record["hat"]);

    return hat !== undefined && hat !== "none" ? hat : (known(COMPANION_HEADWEAR, record["hair"]) ?? DEFAULT_COMPANION_LOOK.head);
  }
}
