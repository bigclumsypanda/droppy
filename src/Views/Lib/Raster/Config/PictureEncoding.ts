import type { RasterEncodingPolicy } from "../Interfaces/RasterEncodingPolicy";

/**
 * Small enough that a few fit the 32 MB Undo history (base64 adds a third). Shared by chat attachments and the project
 * file library, so both land at the same quality.
 */
export const PICTURE_ENCODING: RasterEncodingPolicy = Object.freeze({
  maxDimension: 4096,
  maxBytes: 4 * 1024 * 1024,
  jpegQuality: 0.92,
  minJpegQuality: 0.8,
  downscaleStep: 0.8,
  maxAttempts: 8,
});
