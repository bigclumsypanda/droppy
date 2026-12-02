import { ImageSignatureDetector } from "@/Application/Chat/Images/ImageSignatureDetector";

import { PICTURE_KIND_SNIFF } from "../Config/PictureKindConfig";

/**
 * From the bytes: raster signatures, or an SVG document in UTF-8 (BOM, XML declaration, comments and non-Latin text
 * allowed). The library's own content check still has the last word.
 */
export class PictureKind
{
  static of(bytes: Uint8Array): "png" | "jpeg" | "gif" | "webp" | "svg" | null
  {
    const raster = ImageSignatureDetector.detect(bytes);

    if (raster !== "unknown") {
      return raster;
    }

    return PictureKind.isSvg(bytes) ? "svg" : null;
  }

  private static isSvg(bytes: Uint8Array): boolean
  {
    const head = new TextDecoder("utf-8").decode(bytes.subarray(0, PICTURE_KIND_SNIFF.svgHeadBytes)).replace(/^\u{FEFF}/u, "").trimStart();

    return head.startsWith("<") && PICTURE_KIND_SNIFF.svgRoot.test(head);
  }
}
