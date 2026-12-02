import type { WhiteboardItem } from "../Types/WhiteboardItem";
import type { SaidLine } from "./SaidLine";
import type { WhiteboardCall } from "./WhiteboardCall";

/**
 * Kept from request to request until a new whiteboard starts (`new_whiteboard`, something shown across the whole whiteboard, or
 * no room left).
 */
export interface Whiteboard
{
  /** With a counter when that request opened more than one. */
  readonly id: string;
  /** 1-based. */
  readonly number: number;
  /** The agent's title, else the request it was first drawn for. */
  readonly title: string;
  /** The headline; empty when the agent opened it on its own. */
  readonly request: string;
  readonly said: string;
  readonly lines: readonly SaidLine[];
  /** The user message's id. */
  readonly turn: string;
  /** A thing replaced by a later one names it (`replacedBy`). */
  readonly items: readonly WhiteboardItem[];
  readonly calls: readonly WhiteboardCall[];
  readonly live: boolean;
}
