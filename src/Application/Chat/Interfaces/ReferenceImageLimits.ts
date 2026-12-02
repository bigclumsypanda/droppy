export interface ReferenceImageLimits
{
  /** Compressed bytes per file. */
  readonly maxBytes: number;
  /** Against decompression bombs. */
  readonly maxDimension: number;
  readonly maxPixels: number;
  readonly modelMaxDimension: number;
  readonly modelMaxDataUrlChars: number;
  readonly maxImagesPerTurn: number;
}
