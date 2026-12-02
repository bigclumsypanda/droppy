import type { McpClientPort } from "./McpClientPort";
import type { McpProjectAccess } from "./McpProjectAccess";

/** Taken at each call; the server's client is reconnected first if it dropped. */
export interface McpBindingSources
{
  readonly project: () => McpProjectAccess | null;
  readonly client: (serverId: string) => Promise<McpClientPort>;
}
