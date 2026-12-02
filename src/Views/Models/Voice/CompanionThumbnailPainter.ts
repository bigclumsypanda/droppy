import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";

import { CompanionMotion } from "./CompanionMotion";
import { CompanionRenderer } from "./CompanionRenderer";
import { COMPANION_THUMBNAILS } from "./Config/CompanionThumbnailConfig";
import type { CompanionFrame } from "./Interfaces/CompanionFrame";
import type { CompanionPalette } from "./Interfaces/CompanionPalette";

/**
 * Holds the one WebGL context all of the wardrobe's tiles share. A look whose program is still being built is not
 * drawn: asking starts the building, and a later ask draws it.
 */
export class CompanionThumbnailPainter
{
  private canvas: HTMLCanvasElement | null = null;
  private renderer: CompanionRenderer | null = null;
  private unavailable = false;
  private readonly frame: CompanionFrame = new CompanionMotion({ still: true }).step(0, { phase: "idle", emotion: "neutral", level: 0, pointer: null });

  /** "building" while its program is built; null without WebGL. */
  paint(look: CompanionLook, palette: CompanionPalette): HTMLCanvasElement | "building" | null
  {
    const renderer = this.ready();

    if (renderer === null || this.canvas === null) {
      return null;
    }

    renderer.setLook(look);

    if (!renderer.ready()) {
      return "building";
    }

    const picture = document.createElement("canvas");
    const context = picture.getContext("2d");

    if (context === null) {
      return null;
    }

    renderer.colors(palette);
    renderer.draw(this.frame);

    // The drawing buffer is only kept until the browser shows a frame: it is copied in the same breath.
    picture.width = COMPANION_THUMBNAILS.pixels;
    picture.height = COMPANION_THUMBNAILS.pixels;
    context.drawImage(this.canvas, 0, 0);

    return picture;
  }

  private ready(): CompanionRenderer | null
  {
    if (this.renderer === null && !this.unavailable) {
      this.canvas = document.createElement("canvas");
      this.renderer = CompanionRenderer.create(this.canvas, true);
      this.renderer?.resize(COMPANION_THUMBNAILS.pixels, 1);
      this.unavailable = this.renderer === null;
    }

    return this.renderer;
  }
}
