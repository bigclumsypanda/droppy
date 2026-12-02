import type { McpKeptFile } from "../Interfaces/McpKeptFile";

/** No secrets: only the server's display name, the original tool name and a bounded summary. */
export interface McpToolDetails
{
  readonly mcp: {
    readonly serverId: string;
    readonly serverDisplayName: string;
    readonly toolName: string;
    readonly status: "completed";
    readonly summary: string;
    readonly truncated: boolean;
    /** `null` when the server did not declare `readOnlyHint`. */
    readonly readOnly: boolean | null;
    readonly files: readonly McpKeptFile[];
  };
}
