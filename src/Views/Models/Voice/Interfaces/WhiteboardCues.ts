/** Lets the whiteboard hold each shown thing back until the words before it are heard. */
export interface WhiteboardCues
{
  /** A whiteboard is held back only by the turn it was answered in. */
  readonly turn: number;
  /** No turn is being spoken, or it was cut short. */
  readonly open: boolean;
  /** Tool call ids (`text` for plain text) whose first words are playing or were played. */
  readonly started: readonly string[];
}
