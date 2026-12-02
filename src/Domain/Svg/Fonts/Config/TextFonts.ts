import type { TextFont } from "@/Domain/Svg/Fonts/Interfaces/TextFont";
import type { TextFontWeight } from "@/Domain/Svg/Fonts/Types/TextFontWeight";

const OFL = "SIL OFL 1.1";

/**
 * Bundled as real font files under `public/fonts`: the browser preview and the `resvg` PNG export load the SAME
 * file. All are open licences permitting redistribution and cover Latin and Cyrillic; `public/fonts/README.md`
 * records where each file came from. Adding a family: its files in `public/fonts`, its licence in
 * `public/fonts/licenses`, and one entry here.
 */
export const TEXT_FONTS: readonly TextFont[] = [
  { id: "inter", family: "Inter", label: "Inter", category: "sans", license: OFL, faces: { "400": "Inter-400.ttf", "700": "Inter-700.ttf" } },
  { id: "montserrat", family: "Montserrat", label: "Montserrat", category: "sans", license: OFL, faces: { "400": "Montserrat-400.ttf", "700": "Montserrat-700.ttf" } },
  { id: "nunito", family: "Nunito", label: "Nunito", category: "sans", license: OFL, faces: { "400": "Nunito-400.ttf", "700": "Nunito-700.ttf" } },
  { id: "playfair", family: "Playfair Display", label: "Playfair Display", category: "serif", license: OFL, faces: { "400": "PlayfairDisplay-400.ttf", "700": "PlayfairDisplay-700.ttf" } },
  { id: "pt-serif", family: "PT Serif", label: "PT Serif", category: "serif", license: OFL, faces: { "400": "PTSerif-400.ttf", "700": "PTSerif-700.ttf" } },
  { id: "lora", family: "Lora", label: "Lora", category: "serif", license: OFL, faces: { "400": "Lora-400.ttf", "700": "Lora-700.ttf" } },
  { id: "oswald", family: "Oswald", label: "Oswald", category: "display", license: OFL, faces: { "400": "Oswald-400.ttf", "700": "Oswald-700.ttf" } },
  { id: "comfortaa", family: "Comfortaa", label: "Comfortaa", category: "display", license: OFL, faces: { "400": "Comfortaa-400.ttf", "700": "Comfortaa-700.ttf" } },
  { id: "jetbrains-mono", family: "JetBrains Mono", label: "JetBrains Mono", category: "mono", license: OFL, faces: { "400": "JetBrainsMono-400.ttf", "700": "JetBrainsMono-700.ttf" } },
  { id: "caveat", family: "Caveat", label: "Caveat", category: "script", license: OFL, faces: { "400": "Caveat-400.ttf", "700": "Caveat-700.ttf" } },
  { id: "marck-script", family: "Marck Script", label: "Marck Script", category: "script", license: OFL, faces: { "400": "MarckScript-400.ttf" } },
];

export const DEFAULT_TEXT_FONT_ID = "inter";

export const TEXT_FONT_ASSET_PATH = "/fonts";

/** Lightest first. */
export const TEXT_FONT_WEIGHTS: readonly TextFontWeight[] = ["400", "700"];

/** Appended to a bundled name so an SVG survives a missing bundle. */
export const TEXT_FONT_GENERIC_FALLBACK: Readonly<Record<string, string>> = {
  sans: "sans-serif",
  serif: "serif",
  mono: "monospace",
  display: "sans-serif",
  script: "cursive",
};
