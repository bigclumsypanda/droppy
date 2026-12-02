import { ImageSignatureDetector } from "./ImageSignatureDetector";

/**
 * Best effort from format headers, no decode. Null when unsure: callers fall back to a real decode and the
 * post-decode check.
 */
export class ImageDimensionProbe
{
  static probe(bytes: Uint8Array): { readonly width: number; readonly height: number } | null
  {
    switch (ImageSignatureDetector.detect(bytes)) {
      case "png":
        return ImageDimensionProbe.probePng(bytes);
      case "gif":
        return ImageDimensionProbe.probeGif(bytes);
      case "jpeg":
        return ImageDimensionProbe.probeJpeg(bytes);
      case "webp":
        return ImageDimensionProbe.probeWebp(bytes);
      default:
        return null;
    }
  }

  private static readUint16BE(bytes: Uint8Array, offset: number): number
  {
    return ((bytes[offset] ?? 0) << 8) | (bytes[offset + 1] ?? 0);
  }

  private static readUint32BE(bytes: Uint8Array, offset: number): number
  {
    return (
      (bytes[offset] ?? 0) * 0x1000000
      + (bytes[offset + 1] ?? 0) * 0x10000
      + (bytes[offset + 2] ?? 0) * 0x100
      + (bytes[offset + 3] ?? 0)
    );
  }

  /** SOF markers (0xC0-0xCF minus DHT/JPG/DAC) carry the frame dimensions. */
  private static isStartOfFrame(marker: number): boolean
  {
    const inRange = marker >= 0xc0 && marker <= 0xcf;
    const excluded = marker === 0xc4 || marker === 0xc8 || marker === 0xcc;

    return inRange && !excluded;
  }

  private static probePng(bytes: Uint8Array): { readonly width: number; readonly height: number } | null
  {
    if (bytes.length < 24) {
      return null;
    }

    if (!(bytes[12] === 0x49 && bytes[13] === 0x48 && bytes[14] === 0x44 && bytes[15] === 0x52)) {
      return null;
    }

    return {
      width: ImageDimensionProbe.readUint32BE(bytes, 16),
      height: ImageDimensionProbe.readUint32BE(bytes, 20),
    };
  }

  /** 16-bit LE dimensions at offset 6. */
  private static probeGif(bytes: Uint8Array): { readonly width: number; readonly height: number } | null
  {
    if (bytes.length < 10) {
      return null;
    }

    return {
      width: (bytes[6] ?? 0) | ((bytes[7] ?? 0) << 8),
      height: (bytes[8] ?? 0) | ((bytes[9] ?? 0) << 8),
    };
  }

  /** Bounded walk to the first SOF; anything unexpected falls back to a full decode. */
  private static probeJpeg(bytes: Uint8Array): { readonly width: number; readonly height: number } | null
  {
    let offset = 2;
    const limit = Math.min(bytes.length, 64 * 1024);

    while (offset + 4 <= limit) {
      if (bytes[offset] !== 0xff) {
        return null;
      }

      const marker = bytes[offset + 1];

      if (marker === undefined) {
        return null;
      }

      // SOI/EOI/SOS end the walkable marker stream.
      if (marker === 0xd8 || marker === 0xd9 || marker === 0xda) {
        return null;
      }

      // Standalone markers carry no segment length.
      if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
        offset += 2;
        continue;
      }

      if (ImageDimensionProbe.isStartOfFrame(marker)) {
        if (offset + 9 > bytes.length) {
          return null;
        }

        return {
          width: ImageDimensionProbe.readUint16BE(bytes, offset + 7),
          height: ImageDimensionProbe.readUint16BE(bytes, offset + 5),
        };
      }

      const segmentLength = ImageDimensionProbe.readUint16BE(bytes, offset + 2);

      if (segmentLength < 2) {
        return null;
      }

      offset += 2 + segmentLength;
    }

    return null;
  }

  /** Signature bytes are verified first, so a corrupt chunk tag never yields a confident wrong size. */
  private static probeWebp(bytes: Uint8Array): { readonly width: number; readonly height: number } | null
  {
    if (bytes.length < 30) {
      return null;
    }

    const tag = String.fromCharCode(bytes[12] ?? 0, bytes[13] ?? 0, bytes[14] ?? 0, bytes[15] ?? 0);

    if (tag === "VP8X") {
      const width = (bytes[24] ?? 0) | ((bytes[25] ?? 0) << 8) | ((bytes[26] ?? 0) << 16);
      const height = (bytes[27] ?? 0) | ((bytes[28] ?? 0) << 8) | ((bytes[29] ?? 0) << 16);

      return { width: width + 1, height: height + 1 };
    }

    if (tag === "VP8 ") {
      if (bytes.length < 27) {
        return null;
      }

      if ((bytes[20] ?? 0) !== 0x9d || (bytes[21] ?? 0) !== 0x01 || (bytes[22] ?? 0) !== 0x2a) {
        return null;
      }

      const width = (bytes[23] ?? 0) | ((bytes[24] ?? 0) << 8);
      const height = (bytes[25] ?? 0) | ((bytes[26] ?? 0) << 8);

      return width > 0 && height > 0 ? { width, height } : null;
    }

    if (tag === "VP8L") {
      if (bytes.length < 25 || (bytes[20] ?? 0) !== 0x2f) {
        return null;
      }

      const b1 = bytes[21] ?? 0;
      const b2 = bytes[22] ?? 0;
      const b3 = bytes[23] ?? 0;
      const b4 = bytes[24] ?? 0;

      return {
        width: (b1 | ((b2 & 0x3f) << 8)) + 1,
        height: ((b2 >> 6) | (b3 << 2) | ((b4 & 0x0f) << 10)) + 1,
      };
    }

    return null;
  }
}
