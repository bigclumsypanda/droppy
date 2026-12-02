/*
 * The native buttons stay hidden (they miss the web title bar's baseline and vanish while inactive), so the title bar
 * draws its own dots. Platform chrome colors, not theme tokens.
 *
 * Geometry mirrors AppKit: inset 20px, 12px dots, 8px gap (`left-5`, `size-3`, `gap-2` in the title bar); change them
 * together and keep the 5rem content reserve (WindowTitleBar) larger than the strip.
 */
export const MAC_TRAFFIC_LIGHT_COLORS = {
  close: "#FF5F57",
  minimize: "#FEBC2E",
  zoom: "#28C840",
  inactive: "#D9D9D9",
} as const;

export type MacTrafficLightKind = "close" | "minimize" | "zoom";
