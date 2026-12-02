import type { WhiteboardCall } from "./WhiteboardCall";

export interface WhiteboardExchangeDraft
{
  /** The user message, or the first assistant message when no request came first. */
  readonly id: string;
  readonly request: string;
  readonly calls: WhiteboardCall[];
  /** `text` for plain text; what is shown next follows it. */
  lastSay: string | null;
  opened: number;
}
