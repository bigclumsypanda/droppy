/**
 * Embedded bitmaps are megabytes of base64 the model can neither read nor reproduce: tool results show a short stable
 * token instead, and tool inputs turn the token back into the data.
 */
export const EMBEDDED_RASTER_CONFIG = Object.freeze({
  scheme: "droppy:embedded/",
  /** The data URIs the SVG sanitizer admits on `<image>`. */
  dataUriPattern: /data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+/g,
  tokenPattern: /droppy:embedded\/([a-z0-9]+-[a-z0-9]+)/g,
  /** Shorter data URIs are cheap enough to show as they are. */
  minElidedLength: 256,
});
