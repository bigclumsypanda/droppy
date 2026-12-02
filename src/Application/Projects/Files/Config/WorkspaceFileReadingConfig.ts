/** A long document comes in parts the model asks for one at a time; prepared files of the last few reads stay in memory. */
export const WORKSPACE_FILE_READING = {
  partChars: 20_000,
  maxPages: 300,
  maxChars: 400_000,
  maxSvgChars: 60_000,
  cachedFiles: 16,
} as const;
