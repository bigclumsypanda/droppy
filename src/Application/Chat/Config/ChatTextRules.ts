/**
 * Patterns are source strings so each consumer builds its own RegExp: a shared global regex leaks `lastIndex`
 * between `.test()` and `.replace()`. Markers go into persisted transcripts, so they hold no English words.
 */
export const CHAT_TEXT_RULES = {
  base64RunPattern: "[A-Za-z0-9+/=]{300,}",
  dataUrlPattern: "data:[a-zA-Z0-9/+=;.]+\\s*,\\s*[A-Za-z0-9+/=]+",
  svgTagPattern: "<\\s*(svg|path|g|rect|circle|ellipse|polygon|polyline|text)\\b[^>]*>",
  imageMarker: "[image]",
  svgMarker: "[svg]",
} as const;
