import type { WhiteboardItemSeed } from "./WhiteboardItemSeed";

interface WhiteboardItemFate
{
  /** What the user went on with after the exchange it was shown in; null while that is the newest. */
  readonly answer: string | null;
  /** Takes its place once it is on the whiteboard; null while nothing has. */
  readonly replacedBy: string | null;
}

export type WhiteboardItem = WhiteboardItemSeed & WhiteboardItemFate;

export type AnsweredItem = Extract<WhiteboardItem, { kind: "choices" | "form" | "action" }>;

export type VisualItem = Exclude<WhiteboardItem, { kind: "choices" | "form" | "action" }>;
