import { BundledFontBytes } from "@/Application/Pictures/Fonts/BundledFontBytes";
import type { RenderFontConfig } from "@/Application/Ports/Interfaces/RenderFontConfig";

export class RenderFontSettings
{
  /**
   * Bundled faces first, so a render matches what the app shows; system discovery stays on, so an imported SVG naming a
   * face Droppy does not ship still renders where that face is installed.
   */
  static async forMarkup(svg: string): Promise<RenderFontConfig>
  {
    return {
      loadSystemFonts: true,
      bundledFonts: await BundledFontBytes.forMarkup(svg),
      cacheKey: BundledFontBytes.cacheKeyFor(svg),
    };
  }
}
