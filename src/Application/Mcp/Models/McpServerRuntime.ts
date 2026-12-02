import type { McpClientPort } from "../Interfaces/McpClientPort";
import type { McpServerConfig } from "../Interfaces/McpServerConfig";
import type { McpToolDescriptor } from "../Interfaces/McpToolDescriptor";
import type { McpConnectionStatus } from "../Types/McpConnectionStatus";

/** Only `RemoteMcpManager` mutates these fields; the settings surface sees the immutable `McpServerRuntimeState`. */
export interface McpServerRuntime
{
  /** Replaced in place when only the tool policy or names change (no reconnect). */
  config: McpServerConfig;
  status: McpConnectionStatus;
  client: McpClientPort | null;
  serverName: string | null;
  serverVersion: string | null;
  protocolVersion: string | null;
  /** While `reconnecting`: the last connection's tools, still offered (a call reconnects first). */
  tools: readonly McpToolDescriptor[];
  message: string | null;
  /** Epoch ms; null until the connection comes up. */
  connectedAt: number | null;
  /** Epoch ms; null while none is scheduled. */
  nextAttemptAt: number | null;
}
