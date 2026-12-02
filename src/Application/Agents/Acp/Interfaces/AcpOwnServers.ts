import type { AcpAgentServer } from "./AcpAgentServer";

/**
 * ACP itself has no way to ask an agent for its MCP servers: a session `_meta` has it tell them in a notification of its
 * own, and a local command makes a session tell them without asking the model (no tokens).
 */
export interface AcpOwnServers
{
  readonly meta: Readonly<Record<string, unknown>>;
  readonly notification: string;
  readonly survey: string;
  readonly read: (params: unknown) => readonly AcpAgentServer[] | null;
  /** `mcp__context7`: all of that server's tools. */
  readonly tools: (server: string) => string;
}
