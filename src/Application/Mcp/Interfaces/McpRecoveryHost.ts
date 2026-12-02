import type { McpServerRuntime } from "../Models/McpServerRuntime";

export interface McpRecoveryHost
{
  runtimes(): readonly McpServerRuntime[];
  /** `interactive: false` never opens a browser. */
  renew(runtime: McpServerRuntime, interactive: boolean): Promise<unknown>;
  changed(): void;
}
