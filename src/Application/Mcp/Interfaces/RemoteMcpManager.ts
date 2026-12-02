import type { McpProjectAccess } from "./McpProjectAccess";
import type { McpServerConfig } from "./McpServerConfig";
import type { McpToolBinding } from "./McpToolBinding";
import type { RemoteMcpSnapshot } from "./RemoteMcpSnapshot";

/**
 * `activate` closes every prior project's clients before opening the new set, so no client or tool leaks across
 * projects. A server that lost its connection keeps its last tools and reconnects on its own; calling one of them
 * reconnects it first.
 */
export interface RemoteMcpManager
{
  activate(projectId: string, servers: readonly McpServerConfig[]): Promise<RemoteMcpSnapshot>;
  /** Connects one server of the active project anew (the user asked: a sign-in may open the browser). */
  reconnect(serverId: string): Promise<RemoteMcpSnapshot>;
  /** Before a new agent turn: the project's servers that lost their connection try again now, waiting a few seconds at most. */
  recover(projectId: string): Promise<void>;
  refresh(projectId: string): Promise<RemoteMcpSnapshot>;
  /**
   * What calls of the active project's tools reach of the project they are
   * made in — the pictures `droppy-image:` references name, the files results
   * keep — or null (neither).
   */
  useProject(access: ((projectId: string) => McpProjectAccess | null) | null): void;
  snapshot(): RemoteMcpSnapshot;
  /** Safe to read without awaiting. */
  bindings(): readonly McpToolBinding[];
  subscribe(listener: (snapshot: RemoteMcpSnapshot) => void): () => void;
  deactivate(): Promise<void>;
}
