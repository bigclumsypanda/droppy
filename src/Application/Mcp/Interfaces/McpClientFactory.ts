import type { McpClientHandlers, McpClientPort } from "./McpClientPort";
import type { McpServerConfig } from "./McpServerConfig";

/** `authToken` is read from the secure store for this attempt only and never persisted. */
export interface McpConnectInput
{
  readonly config: McpServerConfig;
  readonly authToken: string | null;
  /** False: a server that needs the user to sign in fails with `McpSignInRequiredError` instead of opening a browser (automatic reconnection). */
  readonly interactive?: boolean;
}

export interface McpClientFactory
{
  connect(input: McpConnectInput, handlers: McpClientHandlers): Promise<McpClientPort>;
}
