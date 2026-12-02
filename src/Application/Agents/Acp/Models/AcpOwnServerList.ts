import type { AcpAgentServer } from "../Interfaces/AcpAgentServer";

/** Null until the agent told them, or for one that cannot tell. Droppy's own server is left out. */
export class AcpOwnServerList
{
  private readonly own: string;
  private readonly listeners = new Set<() => void>();
  private value: readonly AcpAgentServer[] | null = null;

  constructor(own: string)
  {
    this.own = own;
  }

  current(): readonly AcpAgentServer[] | null
  {
    return this.value;
  }

  heard(servers: readonly AcpAgentServer[]): void
  {
    this.value = servers.filter((server) => server.name !== this.own);
    this.tell();
  }

  clear(): void
  {
    if (this.value !== null) {
      this.value = null;
      this.tell();
    }
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }

  private tell(): void
  {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
