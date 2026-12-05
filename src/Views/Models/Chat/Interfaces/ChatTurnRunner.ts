import type { TurnInboxes } from "@/Application/Agents/Interfaces/TurnInboxes";
import type { DocumentAgentRuntimeKind } from "@/Application/Agents/Types/DocumentAgentRuntimeKind";
import type { ToolYield } from "@/Application/Agents/Types/ToolYield";
import type { DocumentChatTurnOutcome } from "../Types/DocumentChatTurnOutcome";
import type { DocumentChatTurnRequest } from "../Types/DocumentChatTurnRequest";

export interface ChatTurnRunner
{
  readonly kind?: DocumentAgentRuntimeKind;
  /** Absent: a turn needs a model chosen in the composer. */
  readonly needsModel?: boolean;
  readonly switchContext: (chatId: string | null) => void;
  readonly runTurn: (request: DocumentChatTurnRequest) => Promise<DocumentChatTurnOutcome>;
  /** Ends the active turn as interrupted, not stopped (the user's new message cut in). */
  readonly interrupt?: () => void;
  readonly abort?: () => void;
  /** Calls under way of a kind give way to the user's message, which the turn takes right after them. */
  readonly yieldTools?: (scope: ToolYield) => void;
  readonly controlling?: () => boolean;
  readonly listenTo?: (inboxes: TurnInboxes | null) => void;
}
