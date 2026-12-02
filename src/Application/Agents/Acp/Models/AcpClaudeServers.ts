import type { AcpAgentServer } from "../Interfaces/AcpAgentServer";

/**
 * From the adapter's raw Agent SDK messages (`_claude/sdkMessage`, asked for with
 * `_meta.claudeCode.emitRawSDKMessages`): a turn's `system`/`init` message names the servers with their status, and
 * a server's tools as `mcp__<server>__<tool>`.
 */
export class AcpClaudeServers
{
  static read(params: unknown): readonly AcpAgentServer[] | null
  {
    const message = AcpClaudeServers.field(params, "message");

    if (AcpClaudeServers.field(message, "type") !== "system" || AcpClaudeServers.field(message, "subtype") !== "init") {
      return null;
    }

    const servers = AcpClaudeServers.field(message, "mcp_servers");
    const tools = AcpClaudeServers.field(message, "tools");
    const names = Array.isArray(tools) ? tools.filter((tool): tool is string => typeof tool === "string") : [];

    if (!Array.isArray(servers)) {
      return [];
    }

    return servers.flatMap((server): AcpAgentServer[] => {
      const name = AcpClaudeServers.field(server, "name");
      const status = AcpClaudeServers.field(server, "status");

      if (typeof name !== "string") {
        return [];
      }

      return [{ name, status: typeof status === "string" ? status : "pending", tools: names.filter((tool) => tool.startsWith(`mcp__${name}__`)).length }];
    });
  }

  private static field(value: unknown, key: string): unknown
  {
    return value !== null && typeof value === "object" ? (value as Record<string, unknown>)[key] : undefined;
  }
}
