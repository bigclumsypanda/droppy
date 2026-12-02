import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";
import { SvgSanitizer } from "@/Application/Security/Svg/SvgSanitizer";
import type { WebAccess } from "@/Application/Workspace/Interfaces/WebAccess";

import { ACP_FALLBACK_REGISTRY, ACP_KNOWN_AGENTS, ACP_REGISTRY_TIMEOUT_MS, ACP_REGISTRY_URL } from "../Config/AcpAgentConfig";
import type { AcpAgentDefinition } from "../Interfaces/AcpAgentDefinition";
import type { AcpCustomAgent } from "../Interfaces/AcpCustomAgent";
import type { AcpRegistryEntry } from "../Interfaces/AcpRegistryEntry";
import { AcpAgents } from "./AcpAgents";

/**
 * The registry is read once per run (built-in entries stand in offline) and waited for a few seconds at most; icons are
 * not waited for, so starting an agent never hangs on the network. Order: installed, known, then the rest npx or uvx
 * can start.
 */
export class AcpAgentCatalog
{
  private readonly web: Pick<WebAccess, "download">;
  private readonly port: Pick<WorkspacePort, "findPrograms">;
  private readonly custom: { ready(): Promise<void>; list(): readonly AcpCustomAgent[] };
  private reading: Promise<readonly AcpAgentDefinition[]> | null = null;
  private known: readonly AcpAgentDefinition[] = [];
  /** Null: it could not be read or was not clean. */
  private readonly icons = new Map<string, Promise<string | null>>();
  private readonly listeners = new Set<() => void>();

  constructor(
    web: Pick<WebAccess, "download">,
    port: Pick<WorkspacePort, "findPrograms">,
    custom: { ready(): Promise<void>; list(): readonly AcpCustomAgent[]; subscribe(listener: () => void): () => void } = AcpAgentCatalog.NONE,
  )
  {
    this.web = web;
    this.port = port;
    this.custom = custom;

    custom.subscribe(() => {
      if (this.reading !== null) {
        void this.refresh();
      }
    });
  }

  private static readonly NONE = { ready: () => Promise.resolve(), list: () => [], subscribe: () => () => undefined };

  current(): readonly AcpAgentDefinition[]
  {
    return this.known;
  }

  list(): Promise<readonly AcpAgentDefinition[]>
  {
    this.reading ??= this.read().then((agents) => {
      this.publish(agents);

      return agents;
    });

    return this.reading;
  }

  refresh(): Promise<readonly AcpAgentDefinition[]>
  {
    this.reading = null;

    return this.list();
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }

  private publish(agents: readonly AcpAgentDefinition[]): void
  {
    this.known = agents;

    for (const listener of this.listeners) {
      listener();
    }
  }

  private async read(): Promise<readonly AcpAgentDefinition[]>
  {
    const [registry] = await Promise.all([this.registry(), this.custom.ready()]);
    const custom = this.custom.list();
    const found = await this.port.findPrograms(AcpAgents.programs(registry, custom)).catch(() => ({}));
    const agents = AcpAgentCatalog.ranked([...custom.map((agent) => AcpAgents.custom(agent, found)), ...registry.map((entry) => AcpAgents.define(entry, found, null))]);

    void this.drawn(registry, agents);

    return agents;
  }

  private async drawn(registry: readonly AcpRegistryEntry[], agents: readonly AcpAgentDefinition[]): Promise<void>
  {
    const icons = new Map(await Promise.all(registry.map(async (entry) => [entry.id, await this.icon(entry.icon)] as const)));

    if (this.known === agents && [...icons.values()].some((icon) => icon !== null)) {
      this.publish(agents.map((agent) => ({ ...agent, icon: icons.get(agent.id) ?? null })));
    }
  }

  private static ranked(agents: readonly AcpAgentDefinition[]): readonly AcpAgentDefinition[]
  {
    const rank = (agent: AcpAgentDefinition): number => (agent.installed ? 0 : 1) + (agent.custom || agent.id in ACP_KNOWN_AGENTS ? 0 : 1);

    return agents.filter((agent) => agent.installed || agent.custom || agent.launches.length > 0 || agent.id in ACP_KNOWN_AGENTS).sort((first, second) =>
      rank(first) - rank(second) || first.title.localeCompare(second.title)
    );
  }

  private async registry(): Promise<readonly AcpRegistryEntry[]>
  {
    let entries: readonly AcpRegistryEntry[] = [];

    try {
      const answer = await this.web.download(ACP_REGISTRY_URL, AbortSignal.timeout(ACP_REGISTRY_TIMEOUT_MS));
      const parsed = JSON.parse(new TextDecoder().decode(answer.bytes)) as { readonly agents?: unknown };

      entries = Array.isArray(parsed.agents) ? parsed.agents.filter(AcpAgentCatalog.isEntry) : [];
    } catch {
      // Offline, or the registry moved: the built-in agents stand in.
    }

    return [...entries, ...ACP_FALLBACK_REGISTRY.filter((fallback) => !entries.some((entry) => entry.id === fallback.id))];
  }

  private icon(url: string | undefined): Promise<string | null>
  {
    if (url === undefined || !url.startsWith("https://")) {
      return Promise.resolve(null);
    }

    let icon = this.icons.get(url);

    if (icon === undefined) {
      icon = this.readIcon(url);
      this.icons.set(url, icon);
    }

    return icon;
  }

  private async readIcon(url: string): Promise<string | null>
  {
    try {
      const answer = await this.web.download(url, AbortSignal.timeout(ACP_REGISTRY_TIMEOUT_MS));
      const clean = SvgSanitizer.sanitize(new TextDecoder().decode(answer.bytes));

      return clean.errors.length > 0 || clean.svg.length === 0 ? null : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(clean.svg)}`;
    } catch {
      return null;
    }
  }

  private static isEntry(this: void, value: unknown): value is AcpRegistryEntry
  {
    if (typeof value !== "object" || value === null) {
      return false;
    }

    const entry = value as Partial<AcpRegistryEntry>;

    return typeof entry.id === "string" && typeof entry.name === "string" && typeof entry.version === "string" && typeof entry.distribution === "object" && entry.distribution !== null;
  }
}
