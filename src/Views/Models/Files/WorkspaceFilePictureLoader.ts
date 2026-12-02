import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";

import { FILE_TILE_PICTURE_MAX_SIDE, SVG_PICTURE_LONG_SIDE } from "./Config/FileTilePictureConfig";
import type { WorkspaceFilePictureSources } from "./Interfaces/WorkspaceFilePictureSources";
import type { WorkspaceFilePictureUrls } from "./Interfaces/WorkspaceFilePictureUrls";

/**
 * An SVG only as the Files reader gives it (sanitized), never from its raw bytes; a raster as an object URL with a
 * tile-sized copy. The Files tab and the chat's picture cards both load through here.
 */
export class WorkspaceFilePictureLoader
{
  static async load(file: WorkspaceFile, sources: WorkspaceFilePictureSources): Promise<WorkspaceFilePictureUrls | null>
  {
    if (WorkspaceFiles.isVector(file)) {
      const reading = await sources.read(file, 1);

      if (reading.kind !== "vector") {
        return null;
      }

      // The sanitized drawing itself keeps its transparency (the reader's picture is flattened for models).
      const url = reading.truncated ? `data:${reading.mediaType};base64,${reading.dataBase64}` : WorkspaceFilePictureLoader.svgUrl(reading.svg, reading.width, reading.height);

      return { url, tile: url };
    }

    // Documents have no picture; reading them still tells whether the project can read them.
    const bytes = await sources.readBytes(file);

    if (!WorkspaceFiles.isImage(file)) {
      return null;
    }

    const picture = new Blob([bytes.slice()], { type: file.mediaType });
    const url = sources.objectUrl(picture);
    const small = await sources.fit(picture, FILE_TILE_PICTURE_MAX_SIDE);

    return { url, tile: small === picture ? url : sources.objectUrl(small) };
  }

  /**
   * Sized by its view box and at least `SVG_PICTURE_LONG_SIDE` long: a canvas rasterizes at that size, so a small drawing
   * scaled up stays sharp.
   */
  private static svgUrl(svg: string, width: number | null, height: number | null): string
  {
    const document = new DOMParser().parseFromString(svg, "image/svg+xml");
    const root = document.documentElement;

    if (root.localName === "svg" && width !== null && height !== null && width > 0 && height > 0) {
      const scale = Math.max(1, SVG_PICTURE_LONG_SIDE / Math.max(width, height));

      root.setAttribute("width", String(Math.round(width * scale)));
      root.setAttribute("height", String(Math.round(height * scale)));
    }

    const markup = root.localName === "svg" ? new XMLSerializer().serializeToString(root) : svg;

    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  }
}
