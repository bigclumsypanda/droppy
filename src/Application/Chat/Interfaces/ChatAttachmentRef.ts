/** Never filesystem paths or original bytes. `status: "invalid"` marks unavailable content. */
export interface ChatAttachmentRef
{
  readonly id: string;
  /** For display only; never a path. */
  readonly name: string;
  /** From signature sniffing, not the browser claim. */
  readonly mediaType: string;
  readonly sizeBytes: number | null;
  /** Orientation applied. */
  readonly width: number | null;
  readonly height: number | null;
  readonly thumbnailDataUrl: string | null;
  readonly modelDataUrl: string | null;
  readonly documentText?: string | null;
  readonly status: "ready" | "invalid";
  /** Degrade reason for `invalid` attachments (i18n-mapped). */
  readonly errorCode: string | null;
  /** Set once sent in a project chat; absent for standalone documents and older chats. */
  readonly fileId?: string | null;
}
