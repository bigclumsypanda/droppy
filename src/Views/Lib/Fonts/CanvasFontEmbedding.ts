import { BundledFontBytes } from "@/Application/Pictures/Fonts/BundledFontBytes";
import type { TextFont } from "@/Domain/Svg/Fonts/Interfaces/TextFont";
import { TextFontCatalogue } from "@/Domain/Svg/Fonts/Models/TextFontCatalogue";
import type { TextFontWeight } from "@/Domain/Svg/Fonts/Types/TextFontWeight";

/**
 * An SVG loaded as an image cannot see `document.fonts` nor fetch font files, so the faces the markup names are inlined
 * as `@font-face` data URIs; until a face has loaded the fallback paints, and `subscribe` listeners repaint once it
 * arrives.
 */
export class CanvasFontEmbedding
{
  private static readonly faces = new Map<string, string>();
  private static readonly pending = new Set<string>();
  private static readonly listeners = new Set<() => void>();

  static apply(markup: string): string
  {
    const rules = TextFontCatalogue.fonts
      .filter((font) => markup.includes(font.family))
      .flatMap((font) => TextFontCatalogue.weightsOf(font).map((weight) => CanvasFontEmbedding.rule(font, weight)))
      .filter((rule): rule is string => rule !== null);

    if (rules.length === 0) {
      return markup;
    }

    const insertAt = CanvasFontEmbedding.rootContentStart(markup);

    if (insertAt === null) {
      return markup;
    }

    return `${markup.slice(0, insertAt)}<style>${rules.join("")}</style>${markup.slice(insertAt)}`;
  }

  static subscribe(listener: () => void): () => void
  {
    CanvasFontEmbedding.listeners.add(listener);

    return () => {
      CanvasFontEmbedding.listeners.delete(listener);
    };
  }

  private static rule(font: TextFont, weight: TextFontWeight): string | null
  {
    const url = TextFontCatalogue.faceUrl(font, weight);

    if (url === undefined) {
      return null;
    }

    const data = CanvasFontEmbedding.faces.get(url);

    if (data === undefined) {
      CanvasFontEmbedding.request(url);

      return null;
    }

    return `@font-face{font-family:"${font.family}";src:url(data:font/ttf;base64,${data}) format("truetype");font-weight:${weight};font-style:normal}`;
  }

  private static request(url: string): void
  {
    if (CanvasFontEmbedding.pending.has(url)) {
      return;
    }

    CanvasFontEmbedding.pending.add(url);

    void BundledFontBytes.load(url).then((bytes) => {
      if (bytes === null) {
        return;
      }

      CanvasFontEmbedding.faces.set(url, CanvasFontEmbedding.base64(bytes));

      for (const listener of CanvasFontEmbedding.listeners) {
        listener();
      }
    });
  }

  /** Skips `>` inside quoted attribute values. */
  private static rootContentStart(markup: string): number | null
  {
    const start = markup.indexOf("<svg");

    if (start < 0) {
      return null;
    }

    let quote: string | null = null;

    for (let index = start; index < markup.length; index += 1) {
      const char = markup[index];

      if (quote !== null) {
        quote = char === quote ? null : quote;
        continue;
      }

      if (char === '"' || char === "'") {
        quote = char;
        continue;
      }

      if (char === ">") {
        return markup[index - 1] === "/" ? null : index + 1;
      }
    }

    return null;
  }

  private static base64(bytes: Uint8Array): string
  {
    const chunk = 0x8000;
    let binary = "";

    for (let offset = 0; offset < bytes.length; offset += chunk) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk));
    }

    return btoa(binary);
  }
}
