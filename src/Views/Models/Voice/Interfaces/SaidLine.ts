/** When it was asked for: ISO time, null when unknown. */
export interface SaidLine
{
  /** The tool call id: a section of the whiteboard's voice, replayed on its own. */
  readonly key: string;
  readonly text: string;
  readonly at: string | null;
}
