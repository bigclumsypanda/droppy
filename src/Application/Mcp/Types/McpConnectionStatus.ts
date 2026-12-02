/** `reconnecting` retries on its own (`McpServerRecovery`). */
export type McpConnectionStatus = "disconnected" | "connecting" | "connected" | "reconnecting" | "error";
