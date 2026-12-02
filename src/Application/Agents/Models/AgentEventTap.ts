import type { AgentTurnSignal } from "../Types/AgentTurnSignal";

/** The voice speaks from these, never from the rendered thread, so redrawing or reopening a chat can never speak again. */
export class AgentEventTap
{
  private readonly listeners = new Set<(signal: AgentTurnSignal) => void>();

  emit(signal: AgentTurnSignal): void
  {
    for (const listener of [...this.listeners]) {
      try {
        listener(signal);
      } catch (error) {
        console.warn("[droppy] agent event listener failed", error);
      }
    }
  }

  subscribe(listener: (signal: AgentTurnSignal) => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }
}
