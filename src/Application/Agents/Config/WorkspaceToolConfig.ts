const PICTURE_TYPES: Readonly<Record<string, string | undefined>> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp" };

export const WORKSPACE_TOOL_CONFIG = Object.freeze({
  readLines: 2000,
  lineChars: 2000,
  pictureBytes: 5 * 1024 * 1024,
  pictureTypes: PICTURE_TYPES,
  pageChars: 30_000,
  /** Default and maximum pictures of a video part on one sheet. */
  mediaFrames: 9,
  mediaMaxFrames: 16,
});
