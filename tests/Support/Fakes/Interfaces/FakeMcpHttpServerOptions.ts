import type { McpToolDescriptor } from "@/Application/Mcp/Interfaces/McpToolDescriptor";

export interface FakeMcpHttpServerOptions
{
  /** `streamable` is a JSON-over-POST server; `sse` is an SSE-only legacy server. */
  readonly mode?: "streamable" | "sse";
  readonly tools?: readonly McpToolDescriptor[];
  readonly delayMs?: number;
  readonly failTool?: boolean;
}
