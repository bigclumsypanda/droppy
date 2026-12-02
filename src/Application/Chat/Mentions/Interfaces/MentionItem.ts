/** Identity is a stable id, never the display name, so renames never break stored mentions. */
export interface MentionItem
{
  readonly type: string;
  readonly id: string;
  readonly label: string;
  readonly description?: string;
  readonly metadata?: Readonly<Record<string, string>>;
}
