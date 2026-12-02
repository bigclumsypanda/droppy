export interface RasterEncodingPolicy
{
  /** Longest side after normalization; larger inputs are downscaled. */
  readonly maxDimension: number;
  /** Encoded byte budget; encoding retries lower quality, then smaller sizes. */
  readonly maxBytes: number;
  readonly jpegQuality: number;
  /** Quality floor tried before shrinking the image further. */
  readonly minJpegQuality: number;
  /** Each retry shrinks the longest side by this factor. */
  readonly downscaleStep: number;
  readonly maxAttempts: number;
}
