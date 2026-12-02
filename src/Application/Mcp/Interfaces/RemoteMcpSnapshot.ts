import type { McpServerRuntimeState } from "./McpServerRuntimeState";
import type { McpToolIssue } from "./McpToolIssue";

/** Secret-free. */
export interface RemoteMcpSnapshot
{
  readonly projectId: string | null;
  readonly servers: readonly McpServerRuntimeState[];
  readonly issues: readonly McpToolIssue[];
}
