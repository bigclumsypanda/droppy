import { MCP_MAX_SERVERS_PER_PROJECT } from "../Config/McpConfig";
import type { McpProjectAccess } from "../Interfaces/McpProjectAccess";
import type { McpServerConfig } from "../Interfaces/McpServerConfig";
import type { McpToolBinding } from "../Interfaces/McpToolBinding";
import type { RemoteMcpManager as RemoteMcpManagerContract } from "../Interfaces/RemoteMcpManager";
import type { RemoteMcpManagerDependencies } from "../Interfaces/RemoteMcpManagerDependencies";
import type { RemoteMcpSnapshot } from "../Interfaces/RemoteMcpSnapshot";
import { McpOffer } from "./McpOffer";
import { McpServerConnector } from "./McpServerConnector";
import { McpServerReconciler } from "./McpServerReconciler";
import { McpServerRecovery } from "./McpServerRecovery";
import type { McpServerRuntime } from "./McpServerRuntime";
import { RemoteMcpRegistry } from "./RemoteMcpRegistry";

/**
 * `activate` closes the previous project's clients first, so switching projects cannot leak tool bindings; edits of the
 * same project keep the clients they do not concern. The resolved bearer token lives only in the transient connect call
 * (`McpServerConnector`); every diagnostic and snapshot is secret-free.
 */
export class RemoteMcpManager implements RemoteMcpManagerContract
{
  private readonly connector: McpServerConnector;
  private readonly recovery: McpServerRecovery;
  private readonly listeners = new Set<(snapshot: RemoteMcpSnapshot) => void>();
  private generation = 0;
  private queue: Promise<unknown> = Promise.resolve();
  private projectAccess: ((projectId: string) => McpProjectAccess | null) | null = null;
  private activeProjectId: string | null = null;
  /** The latest request: the bindings follow it at once, before any connection work. */
  private desired: { readonly projectId: string | null; readonly servers: readonly McpServerConfig[] } = { projectId: null, servers: [] };
  /** Bumped by every activate and deactivate: a queued activate that is no longer the latest request does nothing. */
  private requests = 0;
  private runtimes: readonly McpServerRuntime[] = [];
  private bindingsCache: readonly McpToolBinding[] = [];
  private snapshotCache: RemoteMcpSnapshot = { projectId: null, servers: [], issues: [] };

  constructor(dependencies: RemoteMcpManagerDependencies)
  {
    this.connector = new McpServerConnector(dependencies);

    this.recovery = new McpServerRecovery({
      runtimes: () => this.runtimes,
      renew: (runtime, interactive) => this.renew(runtime, interactive),
      changed: () => this.rebuild(),
    });
  }

  /**
   * Another project: closes the previous clients, then connects these. The same project: a switched-off tool or removed
   * server stops being offered at once (never waiting for another server's connection); then only servers whose
   * connection settings changed are reconnected. Connection work runs one request after another; a request superseded
   * before it started is skipped.
   */
  activate(projectId: string, servers: readonly McpServerConfig[]): Promise<RemoteMcpSnapshot>
  {
    const wanted = servers.slice(0, MCP_MAX_SERVERS_PER_PROJECT);
    const ticket = this.request(projectId, wanted);

    return this.enqueue(() => {
      if (ticket !== this.requests) {
        return Promise.resolve(this.snapshotCache);
      }

      return projectId === this.activeProjectId ? this.reconcile(wanted) : this.restart(projectId, wanted);
    });
  }

  /** The user asked: a sign-in may open the browser. */
  async reconnect(serverId: string): Promise<RemoteMcpSnapshot>
  {
    const runtime = this.runtimes.find((candidate) => candidate.config.id === serverId);

    if (runtime !== undefined) {
      await this.recovery.attempt(runtime, true);
    }

    return this.snapshotCache;
  }

  /** Before a new agent turn; waits a few seconds at most. */
  async recover(projectId: string): Promise<void>
  {
    if (projectId === this.activeProjectId) {
      await this.recovery.recover();
    }
  }

  async refresh(projectId: string): Promise<RemoteMcpSnapshot>
  {
    if (projectId !== this.activeProjectId) {
      return this.snapshotCache;
    }

    await Promise.all(this.runtimes.map((runtime) => this.connector.reloadTools(runtime)));

    return this.rebuild();
  }

  useProject(access: ((projectId: string) => McpProjectAccess | null) | null): void
  {
    this.projectAccess = access;
  }

  snapshot(): RemoteMcpSnapshot
  {
    return this.snapshotCache;
  }

  bindings(): readonly McpToolBinding[]
  {
    return this.bindingsCache;
  }

  subscribe(listener: (snapshot: RemoteMcpSnapshot) => void): () => void
  {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Activations still queued from before do nothing. */
  async deactivate(): Promise<void>
  {
    this.requests += 1;
    this.desired = { projectId: null, servers: [] };

    await this.teardown();
  }

  /** For the active project, what it no longer offers is withdrawn right now. */
  private request(projectId: string, servers: readonly McpServerConfig[]): number
  {
    const previous = this.desired;

    this.requests += 1;
    this.desired = { projectId, servers };

    const sameProject = projectId === this.activeProjectId && previous.projectId === projectId;

    if (sameProject && JSON.stringify(previous.servers) !== JSON.stringify(servers)) {
      this.rebuild();
    }

    return this.requests;
  }

  private async teardown(): Promise<void>
  {
    this.generation += 1;

    const runtimes = this.runtimes;

    this.runtimes = [];
    this.activeProjectId = null;
    this.bindingsCache = [];
    this.snapshotCache = { projectId: null, servers: [], issues: [] };
    this.recovery.sync([]);

    await McpServerConnector.close(runtimes);
    this.publish();
  }

  private enqueue(work: () => Promise<RemoteMcpSnapshot>): Promise<RemoteMcpSnapshot>
  {
    const next = this.queue.then(work);

    this.queue = next.catch(() => undefined);

    return next;
  }

  private async restart(projectId: string, servers: readonly McpServerConfig[]): Promise<RemoteMcpSnapshot>
  {
    await this.teardown();

    const generation = this.generation;

    this.activeProjectId = projectId;

    // Opening a project never opens the browser: a server that needs a sign-in waits for the user to ask (`reconnect`).
    const runtimes = await Promise.all(servers.slice(0, MCP_MAX_SERVERS_PER_PROJECT).map((config) => this.connect(config, generation, false)));

    return this.replace(generation, runtimes, []);
  }

  private async reconcile(servers: readonly McpServerConfig[]): Promise<RemoteMcpSnapshot>
  {
    const generation = this.generation;
    const next = await McpServerReconciler.reconcile(this.runtimes, servers.slice(0, MCP_MAX_SERVERS_PER_PROJECT), (config) => this.connect(config, generation, false));

    return next.changed ? this.replace(generation, next.runtimes, next.retired) : this.snapshotCache;
  }

  /** Unless the project changed meanwhile: then they are closed instead. */
  private async replace(generation: number, runtimes: readonly McpServerRuntime[], retired: readonly McpServerRuntime[]): Promise<RemoteMcpSnapshot>
  {
    if (generation !== this.generation) {
      await McpServerConnector.close(runtimes.filter((runtime) => !this.runtimes.includes(runtime)));

      return this.snapshotCache;
    }

    this.runtimes = runtimes;
    await McpServerConnector.close(retired);

    return this.rebuild();
  }

  /**
   * Connects outside the line of connection work, then takes the connection in line, unless the project or the server's
   * connection settings changed meanwhile, or it did not come up (then `previous` keeps its last tools and says why).
   */
  private async renew(previous: McpServerRuntime, interactive: boolean): Promise<RemoteMcpSnapshot>
  {
    const generation = this.generation;
    const fresh = await this.connect(previous.config, generation, interactive);

    return this.enqueue(async () => {
      // A project switched meanwhile replaced `runtimes`, so `previous` is gone from it too.
      if (!this.runtimes.includes(previous) || !McpOffer.sameConnection(previous.config, fresh.config)) {
        await McpServerConnector.close([fresh]);

        return this.snapshotCache;
      }

      if (fresh.status === "connected") {
        fresh.config = previous.config;

        return this.replace(generation, this.runtimes.map((candidate) => candidate === previous ? fresh : candidate), [previous]);
      }

      previous.status = fresh.status;
      previous.message = fresh.message;

      return this.rebuild();
    });
  }

  private connect(config: McpServerConfig, generation: number, interactive: boolean): Promise<McpServerRuntime>
  {
    // What the server reports later counts only while its project is still the active one.
    return this.connector.connect(config, () => {
      if (generation === this.generation) {
        this.rebuild();
      }
    }, interactive);
  }

  private rebuild(): RemoteMcpSnapshot
  {
    const projectId = this.activeProjectId;

    this.recovery.sync(this.runtimes);

    const runtimes = McpOffer.runtimes(this.runtimes, this.desired.projectId === this.activeProjectId ? this.desired.servers : []);

    const { bindings, issues } = RemoteMcpRegistry.buildBindings(runtimes, {
      project: () => projectId === null ? null : this.projectAccess?.(projectId) ?? null,
      client: (serverId) => this.recovery.client(serverId),
    });

    this.bindingsCache = bindings.map((binding) => McpOffer.guard(binding, (guarded) => this.bindingsCache.includes(guarded)));
    this.snapshotCache = RemoteMcpRegistry.snapshot(this.activeProjectId, runtimes, bindings, issues);
    this.publish();

    return this.snapshotCache;
  }

  private publish(): void
  {
    for (const listener of this.listeners) {
      listener(this.snapshotCache);
    }
  }
}
