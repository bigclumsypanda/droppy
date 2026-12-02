import { DEFAULT_REFERENCE_IMAGE_LIMITS } from "./ReferenceImageDefaults";

export const PICTURE_MAGNIFIER = {
  outputSide: 1024,
  /** A raster is never enlarged beyond this. */
  maxZoom: 32,
  /** In source pixels; a smaller region grows around its center. */
  minRasterSide: 8,
  /** As a share of the drawing's longer side. */
  minVectorShare: 1 / 256,
  /** From this zoom on, raster pixels are drawn as sharp blocks. */
  crispZoom: 3,
  /** Plain reads enlarge pictures whose longer side is below this. */
  smallPictureSide: 384,
  /** Model pictures lose transparency: flattened onto white. */
  backdrop: "#ffffff",
  maxDataUrlChars: DEFAULT_REFERENCE_IMAGE_LIMITS.modelMaxDataUrlChars,
  jpegQualities: [0.92, 0.82, 0.7, 0.55],
  /** Nearest-pixel scaling, so no blended colors appear. */
  colorSampleSide: 256,
  maxColors: 8,
  minColorShare: 0.01,
  /** RGB distance; folds anti-aliasing and JPEG noise into one color. */
  colorMergeDistance: 24,
  /** Per call. */
  maxPicks: 16,
  marker: { color: "#FF00AA", halo: "#FFFFFF", radius: 9, font: "bold 18px sans-serif" },
} as const;
