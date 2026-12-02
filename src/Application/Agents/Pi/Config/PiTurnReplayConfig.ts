export const PI_TURN_REPLAY = {
  /** A larger turn is replayed as its words and record only. */
  maxChars: 1_600_000,
  /** Share of the context window earlier turns may fill whole, and its bounds in tokens. */
  windowShare: 0.35,
  minTokens: 16_000,
  maxTokens: 150_000,
  charsPerToken: 4,
  /** Providers bill a picture by its pixels (about 1.15 megapixels at most), not its encoded bytes. */
  pictureTokens: 1_600,
} as const;
