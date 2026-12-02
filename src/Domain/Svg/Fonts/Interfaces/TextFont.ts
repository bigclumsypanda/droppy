import type { TextFontCategory } from "@/Domain/Svg/Fonts/Types/TextFontCategory";
import type { TextFontWeight } from "@/Domain/Svg/Fonts/Types/TextFontWeight";

export interface TextFont
{
  /** Never written to an SVG. */
  readonly id: string;
  /** Exactly as the bundled face declares it; `TextFontCatalogue.familyOf` appends the generic fallback. */
  readonly family: string;
  /** Never translated. */
  readonly label: string;
  readonly category: TextFontCategory;
  /** Partial on purpose: claiming a bold that is not there would export the regular outlines under a bold label. */
  readonly faces: Readonly<Partial<Record<TextFontWeight, string>>>;
  readonly license: string;
}
