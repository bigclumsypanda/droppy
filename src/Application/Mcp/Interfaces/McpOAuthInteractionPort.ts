import type { McpOAuthSession } from "./McpOAuthSession";

/**
 * Opening the browser and receiving the loopback redirect are the host's job. Without an implementation, a server that
 * requires interactive OAuth is reported as `oauth-requires-helper`.
 */
export interface McpOAuthInteractionPort
{
  prepare(): Promise<McpOAuthSession>;
}
