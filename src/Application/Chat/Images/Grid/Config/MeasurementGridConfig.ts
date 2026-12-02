/** Pixels unless noted. Rulers sit outside the artwork (top and left), so the grid never hides its edges. */
export const MEASUREMENT_GRID_CONFIG = Object.freeze({
  rulerSize: 22,
  fontSize: 11,
  fontFamily: "Inter",
  rulerBackground: "#FFFFFF",
  rulerText: "#111827",
  defaultColor: "#FF00AA",
  defaultOpacity: 0.55,
  /** Share of the opacity for lines between labels. */
  minorOpacityShare: 0.55,
  targetLinePx: 48,
  /** A denser requested step is coarsened. */
  minLinePx: 6,
  minLabelPx: 44,
  majorTickPx: 9,
  minorTickPx: 5,
  maxStep: 1_000_000,
  minOpacity: 0.05,
});

export const MEASUREMENT_GRID_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
