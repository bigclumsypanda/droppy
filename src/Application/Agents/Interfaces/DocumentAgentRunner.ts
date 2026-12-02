import type { DocumentAgentRuntimeKind } from "../Types/DocumentAgentRuntimeKind";
import type { ToolYield } from "../Types/ToolYield";
import type { DocumentAgentTurnOutcome } from "./DocumentAgentTurnOutcome";
import type { DocumentAgentTurnRequest } from "./DocumentAgentTurnRequest";
import type { TurnInboxes } from "./TurnInboxes";

export interface DocumentAgentRunner
{
  readonly kind: DocumentAgentRuntimeKind;
  /** An ACP agent brings its own model. Absent: needed. */
  readonly needsModel?: boolean;
  contextKeyFor(chatId: string): string | null;
  switchContext(chatId: string | null): void;
  runTurn(request: DocumentAgentTurnRequest): Promise<DocumentAgentTurnOutcome>;
  abort(): void;
  /**
   * The user's message cuts in: the turn ends as interrupted, not stopped (a running command goes on in the background),
   * and the next turn is told so.
   */
  interrupt?(): void;
  /** The next calls of that kind give way too, until the message is taken. */
  yieldTools?(scope: ToolYield): void;
  controlling?(): boolean;
  /** A turn takes them right after the calls it is making. */
  listenTo?(inboxes: TurnInboxes | null): void;
}
