/**
 * Anything but text, pictures and embedded resources is reduced to a short inert summary, so a server cannot smuggle
 * executable or filesystem-shaped payloads into the transcript.
 */
export type McpContentBlock = { readonly type: "text"; readonly text: string } | { readonly type: "image"; readonly mimeType: string; readonly dataBase64: string } | {
  readonly type: "resource";
  readonly uri: string;
  readonly mimeType: string | null;
  /** Null for a binary resource. */
  readonly text: string | null;
  /** Null for a text resource. */
  readonly blobBase64: string | null;
} | { readonly type: "summary"; readonly text: string };
