import { MCP_DEFAULT_TIMEOUT_MS, MCP_MAX_TIMEOUT_MS, MCP_MIN_TIMEOUT_MS } from "@/Application/Mcp/Config/McpConfig";
import type { McpServerConfig } from "@/Application/Mcp/Interfaces/McpServerConfig";
import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";

import { WORKSPACE_CONFIG } from "../Config/WorkspaceConfig";
import type { WorkspaceMcpServer } from "../Interfaces/WorkspaceMcpServer";
import { WorkspacePaths } from "./WorkspacePaths";

/**
 * Claude Code's `.mcp.json` shape. `${VAR}` and `${VAR:-default}` come from the server's own `env`; any other
 * variable is left for the native side to fill from the app's environment. A project's entry replaces the home
 * directory's of the same name whole.
 */
export class WorkspaceMcpConfig
{
  private readonly port: Pick<WorkspacePort, "readWorkspaceText">;

  constructor(port: Pick<WorkspacePort, "readWorkspaceText">)
  {
    this.port = port;
  }

  async servers(folder: string, home: string): Promise<readonly WorkspaceMcpServer[]>
  {
    const global = await this.read(home, "global");
    const local = folder === home ? [] : await this.read(folder, "project");
    const names = new Set(local.map((server) => server.name));

    return [...local, ...global.filter((server) => !names.has(server.name))];
  }

  async read(root: string, scope: WorkspaceMcpServer["scope"]): Promise<readonly WorkspaceMcpServer[]>
  {
    const file = WorkspacePaths.resolve(root, root, WORKSPACE_CONFIG.mcpFile);
    let text: string;

    try {
      text = (await this.port.readWorkspaceText(file)).content;
    } catch {
      return [];
    }

    try {
      return WorkspaceMcpConfig.parse(text, { root, scope, file });
    } catch (error) {
      return [{ name: WORKSPACE_CONFIG.mcpFile, scope, file, config: null, problem: `cannot read ${file}: ${error instanceof Error ? error.message : String(error)}` }];
    }
  }

  static parse(text: string, where: { readonly root: string; readonly scope: WorkspaceMcpServer["scope"]; readonly file: string }): readonly WorkspaceMcpServer[]
  {
    const parsed = JSON.parse(text) as unknown;
    const entries = WorkspaceMcpConfig.record(WorkspaceMcpConfig.record(parsed)?.["mcpServers"]);

    if (entries === null) {
      return [];
    }

    return Object.entries(entries).map(([name, entry]) => {
      const server = WorkspaceMcpConfig.record(entry);
      const base = { name, scope: where.scope, file: where.file };

      if (server === null) {
        return { ...base, config: null, problem: "the entry is not an object" };
      }

      if (server["disabled"] === true || server["enabled"] === false) {
        return { ...base, config: null, problem: "switched off in the file" };
      }

      const config = WorkspaceMcpConfig.config(name, server, where);

      return typeof config === "string" ? { ...base, config: null, problem: config } : { ...base, config, problem: null };
    });
  }

  private static config(name: string, server: Readonly<Record<string, unknown>>, where: { readonly root: string; readonly scope: string }): McpServerConfig | string
  {
    const env = WorkspaceMcpConfig.strings(server["env"]);

    const expand = (value: string): string =>
      value.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)(?::-([^}]*))?\}/gu, (whole: string, key: string, fallback?: string) => env[key] ?? (fallback === undefined ? whole : fallback));

    const key = `${where.scope === "project" ? "p" : "g"}_${name.replace(/[^A-Za-z0-9_-]/gu, "_")}`.slice(0, 40);
    const timeout = typeof server["timeout"] === "number" ? Math.min(MCP_MAX_TIMEOUT_MS, Math.max(MCP_MIN_TIMEOUT_MS, server["timeout"])) : MCP_DEFAULT_TIMEOUT_MS;

    const base = {
      id: `${where.scope}:${name}`,
      stableKey: key,
      displayName: name,
      authMode: "none" as const,
      secretRef: null,
      timeoutMs: timeout,
      allowedTools: null,
      deniedTools: [],
    };

    const type = typeof server["type"] === "string" ? server["type"] : null;

    if (typeof server["command"] === "string" && (type === null || type === "stdio")) {
      const args = Array.isArray(server["args"]) ? server["args"].filter((arg): arg is string => typeof arg === "string").map(expand) : [];
      const cwd = typeof server["cwd"] === "string" ? WorkspacePaths.resolve(where.root, where.root, expand(server["cwd"])) : where.root;

      return {
        ...base,
        url: "",
        transportPolicy: "stdio",
        // The launch folder defaults to the file's own folder, as Claude Code does.
        stdio: { command: expand(server["command"]), args, env: Object.fromEntries(Object.entries(env).map(([k, v]) => [k, expand(v)])), cwd },
      };
    }

    if (typeof server["url"] !== "string") {
      return "needs a command (a local server) or a url (a remote one)";
    }

    if (type === null) {
      return 'a url entry needs "type": "http" or "sse"';
    }

    if (type !== "http" && type !== "streamable-http" && type !== "sse") {
      return `the type "${type}" is not supported`;
    }

    const headers = Object.fromEntries(Object.entries(WorkspaceMcpConfig.strings(server["headers"])).map(([k, v]) => [k, expand(v)]));

    const signIn = server["oauth"] === true ? { authMode: "oauth" as const, secretRef: base.stableKey } : {};

    return { ...base, ...signIn, url: expand(server["url"]), transportPolicy: type === "sse" ? "legacy-sse-fallback" : "streamable-http", headers };
  }

  private static strings(value: unknown): Record<string, string>
  {
    const record = WorkspaceMcpConfig.record(value);

    return record === null ? {} : Object.fromEntries(Object.entries(record).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  }

  private static record(value: unknown): Readonly<Record<string, unknown>> | null
  {
    return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
  }
}
