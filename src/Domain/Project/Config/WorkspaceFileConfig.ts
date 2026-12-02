import type { WorkspaceFileType } from "../Interfaces/WorkspaceFileType";

/**
 * `f` and the start of the file's SHA-256, lengthened only while another file starts the same way. An id names its
 * content, so a deleted file's id is never handed to other content. Native validation mirrors the pattern and prefix.
 */
export const WORKSPACE_FILE_ID_PATTERN = /^f[0-9a-f]{12,64}$/u;
export const WORKSPACE_FILE_ID_PREFIX = "f";
export const WORKSPACE_FILE_ID_DIGEST_CHARS = 12;

/** `src-tauri/src/persistence/project_db/file_types.rs` mirrors the per-file bounds. */
export const WORKSPACE_FILE_LIMITS = {
  maxFiles: 256,
  maxFileBytes: 16 * 1024 * 1024,
  maxTotalBytes: 192 * 1024 * 1024,
  maxNameLength: 128,
} as const;

/** The native side checks every file's content against its type (`file_types.rs` mirrors the list). */
export const WORKSPACE_FILE_TYPES: readonly WorkspaceFileType[] = [
  { extension: "png", aliases: [], mediaType: "image/png", kind: "image" },
  { extension: "jpg", aliases: ["jpeg"], mediaType: "image/jpeg", kind: "image" },
  { extension: "webp", aliases: [], mediaType: "image/webp", kind: "image" },
  { extension: "gif", aliases: [], mediaType: "image/gif", kind: "image" },
  { extension: "svg", aliases: [], mediaType: "image/svg+xml", kind: "vector" },
  { extension: "pdf", aliases: [], mediaType: "application/pdf", kind: "document" },
  { extension: "txt", aliases: ["text"], mediaType: "text/plain", kind: "document" },
  { extension: "md", aliases: ["markdown"], mediaType: "text/markdown", kind: "document" },
  { extension: "csv", aliases: [], mediaType: "text/csv", kind: "document" },
  { extension: "json", aliases: [], mediaType: "application/json", kind: "document" },
];
