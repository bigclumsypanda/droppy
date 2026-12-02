export const SVG_LIMITS = {
  maxInputBytes: 16 * 1024 * 1024,
  /** Mirrors native MAX_XML_DEPTH. */
  maxDepth: 256,
  /** Mirrors native MAX_XML_NODES. */
  maxElements: 200_000,
  maxAttributeLength: 4096,
  /** `d`, `points`: real path data routinely exceeds the generic attribute cap. */
  maxPathDataLength: 256 * 1024,
  /** `data:image/*;base64,…` on `<image>`: PDF/Inkscape exports embed megabyte-sized scans the generic cap would strip. */
  maxEmbeddedRasterLength: 12 * 1024 * 1024,
  maxAttributesPerElement: 256,
  maxIdLength: 64,
  /** Inside `style`. */
  maxCssValueLength: 1024,
} as const;
