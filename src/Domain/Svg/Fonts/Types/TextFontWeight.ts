/**
 * Deliberately two: a weight with no file behind it would be synthesised by the browser and ignored by `resvg`, so
 * the preview and the PNG export would disagree.
 */
export type TextFontWeight = "400" | "700";
