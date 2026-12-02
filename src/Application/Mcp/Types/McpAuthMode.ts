/**
 * `oauth`: the browser opens only when the user asks to sign in (`RemoteMcpManager.reconnect`); opening a project
 * connects with the kept tokens.
 */
export type McpAuthMode = "none" | "bearer" | "oauth";
