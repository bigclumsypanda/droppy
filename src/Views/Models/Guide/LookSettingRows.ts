import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";
import { CompanionCoats } from "@/Application/Preferences/Models/CompanionCoats";

import { SettingWords } from "./SettingWords";
import type { SettingLine } from "./Types/SettingLine";

/** The Droppy page's Look tab. Typed over every part, so a new one needs its line. */
export class LookSettingRows
{
  private static readonly ROWS: { readonly [Part in keyof CompanionLook]: (look: CompanionLook) => SettingLine | null } = {
    shape: (look) => LookSettingRows.named("voice:look.tabs.body", `voice:look.shapes.${look.shape}`),
    tint: (look) => LookSettingRows.isAnimal(look) ? null : LookSettingRows.named("voice:look.groups.color", `voice:look.tints.${look.tint}`),
    coat: (look) => {
      const worn = CompanionCoats.worn(look);

      return worn === null ? null : LookSettingRows.named("voice:look.groups.coat", `voice:look.coats.${worn}`);
    },
    eyes: (look) => LookSettingRows.named("voice:look.groups.eyes", `voice:look.eyeStyles.${look.eyes}`),
    sparkle: (look) => SettingWords.line("droppy", SettingWords.t("voice:look.sparkle"), SettingWords.onOff(look.sparkle)),
    cheeks: (look) => SettingWords.line("droppy", SettingWords.t("voice:look.cheeks"), SettingWords.onOff(look.cheeks)),
    head: (look) => LookSettingRows.named("voice:look.tabs.head", `voice:look.heads.${look.head}`),
    face: (look) => LookSettingRows.named("voice:look.groups.facewear", `voice:look.facewear.${look.face}`),
    outfit: (look) => LookSettingRows.named("voice:look.groups.outfit", `voice:look.outfits.${look.outfit}`),
    energy: (look) => SettingWords.line("droppy", SettingWords.t("voice:look.energy"), SettingWords.percent(look.energy)),
  };

  static lines(look: CompanionLook): readonly SettingLine[]
  {
    return Object.values(LookSettingRows.ROWS).map((row) => row(look)).filter((line) => line !== null);
  }

  private static named(label: string, value: string): SettingLine
  {
    return SettingWords.line("droppy", SettingWords.t(label), SettingWords.t(value));
  }

  private static isAnimal(look: CompanionLook): boolean
  {
    return CompanionCoats.species(look.shape) !== "drop";
  }
}
