import type { McpCallResult } from "./McpCallResult";

/** `toolName` keeps the server's own name, so calls and diagnostics map back to it. */
export interface McpToolBinding
{
  readonly modelName: string;
  readonly serverId: string;
  readonly serverDisplayName: string;
  readonly toolName: string;
  readonly description: string;
  readonly inputSchema: Readonly<Record<string, unknown>>;
  /** `null` when the server did not declare `readOnlyHint`. */
  readonly readOnly: boolean | null;
  /** `interactive: false` refuses a call that would need the user to sign in again (see `McpToolCallInput`). */
  readonly call: (args: Readonly<Record<string, unknown>>, signal?: AbortSignal, options?: { readonly interactive?: boolean }) => Promise<McpCallResult>;
}
