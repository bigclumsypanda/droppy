export interface WhiteboardFormMark
{
  /** From 1. */
  readonly question: number;
  readonly ok: boolean;
  readonly note: string | null;
}
