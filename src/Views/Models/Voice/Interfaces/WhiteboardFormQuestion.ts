export interface WhiteboardFormQuestion
{
  /** Markdown with formulas; `[?]` marks a blank to fill. */
  readonly text: string;
  /** Answers to pick from; null for blanks or a free answer. */
  readonly options: readonly string[] | null;
  readonly multiple: boolean;
  /** The right option numbers ("2", "1,3") or blank values ("4 | 8"), when the agent gave them. */
  readonly answer: string | null;
}
