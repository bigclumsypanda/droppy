export interface MentionableFile
{
  readonly id: string;
  readonly projectId: string;
  readonly name: string;
  /** `image`, `vector` or `document`. */
  readonly kind: string;
}
