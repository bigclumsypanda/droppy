import type { McpServices } from "@/Application/Mcp/Interfaces/McpServices";
import type { RemoteMcpSnapshot } from "@/Application/Mcp/Interfaces/RemoteMcpSnapshot";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

import type { ChatWorkspace } from "./ChatWorkspace";

export interface ProjectMcpActivationInput
{
  readonly mcpServices: McpServices;
  readonly workspace: ChatWorkspace;
  readonly project: ProjectFile | null;
  readonly onSnapshot: (snapshot: RemoteMcpSnapshot) => void;
}
