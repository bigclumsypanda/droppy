import { TextFontCatalogue } from "@/Domain/Svg/Fonts/Models/TextFontCatalogue";

/**
 * Registered from the catalogue (Font Loading API), so a family cannot be in the picker yet missing from CSS; `resvg`
 * gets the same files at export, keeping the canvas and the PNG identical.
 */
export class BundledFontFaces
{
  private static registered = false;

  /** Idempotent: repeated calls (hot reload, remount) register nothing twice. */
  static register(): void
  {
    if (BundledFontFaces.registered || typeof document === "undefined" || document.fonts === undefined) {
      return;
    }

    BundledFontFaces.registered = true;

    for (const font of TextFontCatalogue.fonts) {
      for (const weight of TextFontCatalogue.weightsOf(font)) {
        const face = new FontFace(font.family, `url(${TextFontCatalogue.faceUrl(font, weight) ?? ""})`, { weight, style: "normal", display: "swap" });

        // Fire-and-forget: a face that fails to arrive leaves the fallback in place.
        void face.load().then((loaded) => document.fonts.add(loaded)).catch((error: unknown) => {
          console.warn("[droppy] bundled font failed to load:", font.family, weight, error);
        });
      }
    }
  }
}
