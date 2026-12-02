export interface CopyableText
{
  /** "" for none. */
  readonly picked: string;
  /** Null for a block with none to copy (a picture). */
  readonly whole: string | null;
}
