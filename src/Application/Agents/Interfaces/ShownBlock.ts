export interface ShownBlock
{
  readonly kind: string;
  /** What `edit_shown` may find: the title, the main text, a question and its answers. */
  readonly texts: readonly string[];
  /** Answers a choice offers or questions a form asks; 0 for other kinds. */
  readonly parts: number;
}
