import type { CompanionStatus } from "./Interfaces/CompanionStatus";

export class CompanionStatusStore
{
  private status: CompanionStatus = { model: null, context: null };
  private readonly listeners = new Set<() => void>();

  get current(): CompanionStatus
  {
    return this.status;
  }

  set(status: CompanionStatus): void
  {
    if (status.model === this.status.model && status.context === this.status.context) {
      return;
    }

    this.status = status;

    for (const listener of [...this.listeners]) {
      listener();
    }
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }
}
