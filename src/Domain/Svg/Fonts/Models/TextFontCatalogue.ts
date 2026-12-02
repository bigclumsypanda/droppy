import { DEFAULT_TEXT_FONT_ID, TEXT_FONT_ASSET_PATH, TEXT_FONT_GENERIC_FALLBACK, TEXT_FONT_WEIGHTS, TEXT_FONTS } from "@/Domain/Svg/Fonts/Config/TextFonts";
import type { TextFont } from "@/Domain/Svg/Fonts/Interfaces/TextFont";
import type { TextFontWeight } from "@/Domain/Svg/Fonts/Types/TextFontWeight";

export class TextFontCatalogue
{
  static get fonts(): readonly TextFont[]
  {
    return TEXT_FONTS;
  }

  static byId(id: string | undefined): TextFont | undefined
  {
    return TEXT_FONTS.find((font) => font.id === id);
  }

  static familyOf(id: string | undefined): string
  {
    const font = TextFontCatalogue.byId(id) ?? TextFontCatalogue.byId(DEFAULT_TEXT_FONT_ID);

    if (font === undefined) {
      return "sans-serif";
    }

    return TextFontCatalogue.familyStack(font);
  }

  static familyStack(font: TextFont): string
  {
    const generic = TEXT_FONT_GENERIC_FALLBACK[font.category] ?? "sans-serif";

    return `${TextFontCatalogue.quoted(font.family)}, ${generic}`;
  }

  /**
   * Matches the first family in the stack, case- and quote-insensitive (`Inter, sans-serif` and `'Inter'` alike). A
   * face Droppy does not ship returns undefined, so the SVG keeps its own value.
   */
  static idForFamily(family: string | undefined): string | undefined
  {
    if (family === undefined) {
      return undefined;
    }

    const head = TextFontCatalogue.primaryFamily(family);

    if (head.length === 0) {
      return undefined;
    }

    return TEXT_FONTS.find((font) => font.family.toLowerCase() === head)?.id;
  }

  static weightsOf(font: TextFont): readonly TextFontWeight[]
  {
    return TEXT_FONT_WEIGHTS.filter((weight) => font.faces[weight] !== undefined);
  }

  /** A single-weight face answers with what it has, or the Inspector would show a Bold that exports as regular. */
  static resolveWeight(font: TextFont | undefined, requested: string | undefined): TextFontWeight
  {
    const available = font === undefined ? TEXT_FONT_WEIGHTS : TextFontCatalogue.weightsOf(font);
    const wanted: TextFontWeight = requested === "700" ? "700" : "400";

    return available.includes(wanted) ? wanted : available[0] ?? "400";
  }

  static faceUrl(font: TextFont, weight: TextFontWeight): string | undefined
  {
    const file = font.faces[weight];

    return file === undefined ? undefined : `${TEXT_FONT_ASSET_PATH}/${file}`;
  }

  private static quoted(family: string): string
  {
    return family.includes(" ") ? `'${family}'` : family;
  }

  private static primaryFamily(family: string): string
  {
    return (family.split(",")[0] ?? "").trim().replace(/^['"]|['"]$/g, "").toLowerCase();
  }
}
