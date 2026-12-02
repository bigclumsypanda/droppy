import type { McpServerConfig } from "@/Application/Mcp/Interfaces/McpServerConfig";

export interface WorkspaceMcpServer
{
  readonly name: string;
  readonly scope: "project" | "global";
  readonly file: string;
  readonly config: McpServerConfig | null;
  readonly problem: string | null;
}
