import type { DocumentAgentRunner } from "@/Application/Agents/Interfaces/DocumentAgentRunner";
import type { DocumentAgentTurnOutcome } from "@/Application/Agents/Interfaces/DocumentAgentTurnOutcome";
import type { DocumentAgentTurnRequest } from "@/Application/Agents/Interfaces/DocumentAgentTurnRequest";
import type { TurnInboxes } from "@/Application/Agents/Interfaces/TurnInboxes";
import type { DocumentAgentRuntimeKind } from "@/Application/Agents/Types/DocumentAgentRuntimeKind";
import type { ToolYield } from "@/Application/Agents/Types/ToolYield";

import type { AgentEventTap } from "./AgentEventTap";

/**
 * Copies every live event of a turn to an `AgentEventTap`, framed by the turn's start and end; the chat runtime still
 * gets every event unchanged.
 */
export class TappedAgentRunner implements DocumentAgentRunner
{
  private readonly inner: DocumentAgentRunner;
  private readonly tap: AgentEventTap;

  constructor(inner: DocumentAgentRunner, tap: AgentEventTap)
  {
    this.inner = inner;
    this.tap = tap;
  }

  get kind(): DocumentAgentRuntimeKind
  {
    return this.inner.kind;
  }

  get needsModel(): boolean
  {
    return this.inner.needsModel !== false;
  }

  contextKeyFor(chatId: string): string | null
  {
    return this.inner.contextKeyFor(chatId);
  }

  switchContext(chatId: string | null): void
  {
    this.inner.switchContext(chatId);
  }

  interrupt(): void
  {
    this.inner.interrupt?.();
  }

  abort(): void
  {
    this.inner.abort();
  }

  yieldTools(scope: ToolYield): void
  {
    this.inner.yieldTools?.(scope);
  }

  controlling(): boolean
  {
    return this.inner.controlling?.() === true;
  }

  listenTo(inboxes: TurnInboxes | null): void
  {
    this.inner.listenTo?.(inboxes);
  }

  async runTurn(request: DocumentAgentTurnRequest): Promise<DocumentAgentTurnOutcome>
  {
    this.tap.emit({ kind: "started", chatId: request.chatId });
    let failed = true;

    try {
      const outcome = await this.inner.runTurn({
        ...request,
        onEvent: (event) => {
          request.onEvent(event);
          this.tap.emit({ kind: "event", chatId: request.chatId, event });
        },
      });

      failed = outcome.result.outcome === "error";

      return outcome;
    } finally {
      this.tap.emit({ kind: "ended", chatId: request.chatId, failed });
    }
  }
}
