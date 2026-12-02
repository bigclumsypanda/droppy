export const MARKDOWN_BLOCK_PATTERNS = Object.freeze({
  fence: /^ {0,3}(`{3,}|~{3,})/,
  blankLine: /^\s*$/,
  /** Indented lines continue the previous block. */
  unindented: /^\S/,
  /** Continues the previous (loose) list instead of starting a new block. */
  listItem: /^(?:[-*+]|\d{1,9}[.)])(?:\s|$)/,
});
