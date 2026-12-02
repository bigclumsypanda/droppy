import type { AgentLibraryRepository } from "@/Application/Persistence/Interfaces/AgentLibraryRepository";

import type { AcpCustomAgent } from "../Interfaces/AcpCustomAgent";

/**
 * Kept in the agent library (rows of kind `acp`), loaded once; a write reaches the database first. Without a usable
 * database they last for the session.
 */
export class AcpCustomAgents
{
  private readonly repository: Pick<AgentLibraryRepository, "list" | "put" | "remove">;
  private readonly listeners = new Set<() => void>();
  private entries: readonly AcpCustomAgent[] = [];
  private loading: Promise<void> | null = null;
  private stored = false;

  constructor(repository: Pick<AgentLibraryRepository, "list" | "put" | "remove">)
  {
    this.repository = repository;
  }

  /** Never throws. */
  ready(): Promise<void>
  {
    this.loading ??= this.load();

    return this.loading;
  }

  list(): readonly AcpCustomAgent[]
  {
    return this.entries;
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }

  async put(agent: AcpCustomAgent): Promise<void>
  {
    await this.ready();

    if (this.stored) {
      await this.repository.put({ kind: "acp", id: agent.id, value: JSON.stringify(agent), updatedAt: agent.updatedAt });
    }

    this.entries = AcpCustomAgents.sorted([...this.entries.filter((entry) => entry.id !== agent.id), agent]);
    this.changed();
  }

  async remove(id: string): Promise<void>
  {
    await this.ready();

    if (this.stored) {
      await this.repository.remove("acp", id);
    }

    this.entries = this.entries.filter((entry) => entry.id !== id);
    this.changed();
  }

  /** Null for a damaged row or one written by something else. */
  static decode(value: string): AcpCustomAgent | null
  {
    try {
      const parsed = JSON.parse(value) as Partial<AcpCustomAgent>;
      const strings = (list: unknown): list is string[] => Array.isArray(list) && list.every((item) => typeof item === "string");
      const env = parsed.env;
      const envOk = typeof env === "object" && env !== null && Object.values(env).every((item) => typeof item === "string");

      if (typeof parsed.id !== "string" || typeof parsed.name !== "string" || typeof parsed.command !== "string" || !strings(parsed.args) || !envOk) {
        return null;
      }

      return { id: parsed.id, name: parsed.name, command: parsed.command, args: parsed.args, env, updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : "" };
    } catch {
      return null;
    }
  }

  private async load(): Promise<void>
  {
    try {
      const rows = await this.repository.list("acp");

      this.entries = AcpCustomAgents.sorted(rows.map((row) => AcpCustomAgents.decode(row.value)).filter((agent) => agent !== null));
      this.stored = true;
    } catch {
      this.stored = false;
    }

    this.changed();
  }

  private changed(): void
  {
    for (const listener of this.listeners) {
      listener();
    }
  }

  private static sorted(agents: readonly AcpCustomAgent[]): readonly AcpCustomAgent[]
  {
    return [...agents].sort((left, right) => left.name.localeCompare(right.name, "en"));
  }
}
