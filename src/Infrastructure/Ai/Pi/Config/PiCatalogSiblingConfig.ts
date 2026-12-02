export const PI_CATALOG_SIBLING = {
  /** `claude-haiku-5-5`, `gpt-5.5-mini`. */
  separator: /[-._]/u,
  number: /^\d+$/u,
  /** A snapshot date (`20251001`), not a version. */
  dateDigits: 8,
} as const;
