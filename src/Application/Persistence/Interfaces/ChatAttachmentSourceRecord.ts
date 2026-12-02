import type { ChatAttachmentSourceKind } from "../Types/ChatAttachmentSourceKind";

/** Kept beside the transcript: a raster at full quality (well above the model derivative) or SVG already sanitized. */
export interface ChatAttachmentSourceRecord
{
  readonly attachmentId: string;
  readonly kind: ChatAttachmentSourceKind;
  readonly mediaType: string;
  /** The SVG's intrinsic size is its viewBox. */
  readonly width: number;
  readonly height: number;
  /** Base64 for a raster; sanitized markup for SVG. */
  readonly data: string;
}
