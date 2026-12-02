import type { CompanionColor, CompanionPalette } from "./Interfaces/CompanionPalette";

/** Theme tokens are OKLCH, which a shader cannot take: each is painted on a one-pixel canvas and read back as sRGB. */
export class CompanionPaletteReader
{
  private static readonly FALLBACK: CompanionColor = [0.42, 0.36, 0.86];

  static read(element: Element): CompanionPalette
  {
    const style = getComputedStyle(element);
    const pixel = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const token = (name: string): CompanionColor => CompanionPaletteReader.parts(pixel, style.getPropertyValue(name).trim());

    return { core: token("--companion-core"), flow: token("--companion-flow"), glow: token("--companion-glow") };
  }

  private static parts(pixel: CanvasRenderingContext2D | null, color: string): CompanionColor
  {
    if (pixel === null || color.length === 0) {
      return CompanionPaletteReader.FALLBACK;
    }

    pixel.clearRect(0, 0, 1, 1);
    pixel.fillStyle = color;
    pixel.fillRect(0, 0, 1, 1);

    const [red = 0, green = 0, blue = 0] = pixel.getImageData(0, 0, 1, 1).data;

    return [red / 255, green / 255, blue / 255];
  }
}
