/** Bounds the picture a tool card keeps of what the agent saw, so SQLite rows stay bounded. */
export const CHAT_TOOL_PREVIEW_LIMITS = {
  maxBase64Chars: 1_500_000,
  /** Renders reach 1568 px and magnified views 1024 px plus rulers. */
  maxSide: 2048,
  mediaTypes: ["image/png", "image/jpeg"],
  maxLabelChars: 128,
} as const;
