import type { MediaKind } from "@/Application/Workspace/Types/MediaKind";

export interface WhiteboardMedia
{
  /** Relative to the chat's folder, absolute, or a link. */
  readonly source: string;
  readonly name: string;
  readonly kind: MediaKind;
  readonly mediaType: string;
  /** An object URL of the bytes, or the link; null for text and for files shown by name. */
  readonly url: string | null;
  readonly text: string | null;
  readonly size: number | null;
}
