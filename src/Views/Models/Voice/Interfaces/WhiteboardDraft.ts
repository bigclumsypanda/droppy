import type { WhiteboardItemSeed } from "../Types/WhiteboardItemSeed";
import type { WhiteboardExchangeDraft } from "./WhiteboardExchangeDraft";
import type { WhiteboardSay } from "./WhiteboardSay";

export interface WhiteboardDraft
{
  readonly id: string;
  /** Null while it has none. */
  title: string | null;
  /** Each with the later thing that took its cells (null while nothing has). */
  items: { item: WhiteboardItemSeed; replacedBy: string | null }[];
  exchanges: WhiteboardExchangeDraft[];
  said: WhiteboardSay[];
  /** How many of `said` came before the last thing shown on it: what follows leads to what comes next. */
  settled: number;
}
