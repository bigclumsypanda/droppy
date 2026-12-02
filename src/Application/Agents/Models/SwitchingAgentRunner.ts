import type { DocumentAgentRunner } from "../Interfaces/DocumentAgentRunner";
import type { DocumentAgentTurnOutcome } from "../Interfaces/DocumentAgentTurnOutcome";
import type { DocumentAgentTurnRequest } from "../Interfaces/DocumentAgentTurnRequest";
import type { TurnInboxes } from "../Interfaces/TurnInboxes";
import type { DocumentAgentRuntimeKind } from "../Types/DocumentAgentRuntimeKind";
import type { ToolYield } from "../Types/ToolYield";

/**
 * Each turn is run by the runtime `choose` names when it starts; stopping, interrupting and switching chats reach the
 * runtime of the turn under way. Nothing else in the app tells the runtimes apart.
 */
export class SwitchingAgentRunner implements DocumentAgentRunner
{
  private readonly runners: Readonly<Record<DocumentAgentRuntimeKind, DocumentAgentRunner>>;
  private readonly choose: () => DocumentAgentRuntimeKind;
  private active: DocumentAgentRunner | null = null;

  constructor(runners: Readonly<Record<DocumentAgentRuntimeKind, DocumentAgentRunner>>, choose: () => DocumentAgentRuntimeKind)
  {
    this.runners = runners;
    this.choose = choose;
  }

  get kind(): DocumentAgentRuntimeKind
  {
    return this.current().kind;
  }

  get needsModel(): boolean
  {
    return this.current().needsModel !== false;
  }

  contextKeyFor(chatId: string): string | null
  {
    return this.current().contextKeyFor(chatId);
  }

  switchContext(chatId: string | null): void
  {
    for (const runner of Object.values(this.runners)) {
      runner.switchContext(chatId);
    }
  }

  async runTurn(request: DocumentAgentTurnRequest): Promise<DocumentAgentTurnOutcome>
  {
    const runner = this.current();

    // A turn of the other runtime still under way is cut into, as a new message cuts into one of the same.
    if (this.active !== null && this.active !== runner) {
      this.active.interrupt?.();
    }

    this.active = runner;

    try {
      return await runner.runTurn(request);
    } finally {
      if (this.active === runner) {
        this.active = null;
      }
    }
  }

  abort(): void
  {
    (this.active ?? this.current()).abort();
  }

  interrupt(): void
  {
    (this.active ?? this.current()).interrupt?.();
  }

  yieldTools(scope: ToolYield): void
  {
    this.active?.yieldTools?.(scope);
  }

  controlling(): boolean
  {
    return this.active?.controlling?.() === true;
  }

  listenTo(inboxes: TurnInboxes | null): void
  {
    for (const runner of Object.values(this.runners)) {
      runner.listenTo?.(inboxes);
    }
  }

  private current(): DocumentAgentRunner
  {
    return this.runners[this.choose()];
  }
}
