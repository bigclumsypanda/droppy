import type { FetchLike } from "@modelcontextprotocol/client";

import type { McpOAuthInteractionPort } from "@/Application/Mcp/Interfaces/McpOAuthInteractionPort";
import type { McpSecretStorePort } from "@/Application/Mcp/Interfaces/McpSecretStorePort";
import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";

/**
 * Absent by default: interactive OAuth needs a host interaction boundary, so a server that requires it is reported
 * as `oauth-requires-helper`.
 */
export interface SdkMcpClientFactoryOptions
{
  /** The webview `fetch` (CORS-bound) when absent. */
  readonly fetch?: FetchLike;
  /** Without it a `.mcp.json` command entry cannot connect. */
  readonly local?: Pick<WorkspacePort, "startLocalServer" | "sendToLocalServer" | "stopLocalServer">;
  readonly oauth?: {
    readonly interaction: McpOAuthInteractionPort;
    readonly secretStore: McpSecretStorePort;
  };
}
