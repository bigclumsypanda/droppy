/**
 * `legacy-sse-fallback` retries an older server over SSE; `stdio` runs a local program (a `.mcp.json` `command`) through
 * the native side.
 */
export type McpTransportPolicy = "streamable-http" | "legacy-sse-fallback" | "stdio";
