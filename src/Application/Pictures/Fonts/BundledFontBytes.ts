import type { TextFont } from "@/Domain/Svg/Fonts/Interfaces/TextFont";
import { TextFontCatalogue } from "@/Domain/Svg/Fonts/Models/TextFontCatalogue";

/**
 * `resvg` has its own font database and cannot see what the webview loaded, so faces travel with the render request.
 * Only families the markup names are sent: all of them would push over a megabyte across IPC per thumbnail. Files are
 * cached for the session (immutable assets).
 */
export class BundledFontBytes
{
  private static readonly cache = new Map<string, Promise<Uint8Array | null>>();

  /** In catalogue order. */
  static async forMarkup(svg: string): Promise<readonly Uint8Array[]>
  {
    const used = TextFontCatalogue.fonts.filter((font) => BundledFontBytes.mentions(svg, font));

    const urls = used.flatMap((font) => TextFontCatalogue.weightsOf(font).map((weight) => TextFontCatalogue.faceUrl(font, weight)))
      .filter((url): url is string => url !== undefined);

    const loaded = await Promise.all(urls.map((url) => BundledFontBytes.load(url)));

    return loaded.filter((bytes): bytes is Uint8Array => bytes !== null);
  }

  /** The bytes are immutable, so the family names identify them exactly and the cache never fingerprints megabytes. */
  static cacheKeyFor(svg: string): string
  {
    const used = TextFontCatalogue.fonts.filter((font) => BundledFontBytes.mentions(svg, font)).map((font) => font.id);

    return `bundled:${used.join("+")}`;
  }

  private static mentions(svg: string, font: TextFont): boolean
  {
    return svg.includes(font.family);
  }

  /** Session-cached; null when it cannot be read. */
  static load(url: string): Promise<Uint8Array | null>
  {
    const cached = BundledFontBytes.cache.get(url);

    if (cached !== undefined) {
      return cached;
    }

    const pending = BundledFontBytes.read(url);
    BundledFontBytes.cache.set(url, pending);

    return pending;
  }

  private static async read(url: string): Promise<Uint8Array | null>
  {
    try {
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      return new Uint8Array(await response.arrayBuffer());
    } catch (error) {
      // A missing face degrades the export, never fails it: the renderer still has system fonts and the generic fallback.
      console.warn("[droppy] bundled font unavailable for rendering:", url, error);

      return null;
    }
  }
}
