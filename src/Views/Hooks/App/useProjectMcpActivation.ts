import { useEffect, useMemo } from "react";

import type { McpServerConfig } from "@/Application/Mcp/Interfaces/McpServerConfig";

import type { ProjectMcpActivationInput } from "./Interfaces/ProjectMcpActivationInput";

/**
 * Activating a project closes any prior project's connections, so a switch can never leak another project's tools. A
 * server whose entry did not change keeps its connection when the files are read again.
 */
export function useProjectMcpActivation({ mcpServices, workspace, project, onSnapshot }: ProjectMcpActivationInput): void
{
  const servers = useMemo(() => workspace.mcpServers.flatMap((server): readonly McpServerConfig[] => server.config === null ? [] : [server.config]), [workspace.mcpServers]);

  // A re-read that found the same files reconnects nothing.
  const signature = JSON.stringify(servers);
  const projectId = project?.id ?? null;
  const ready = workspace.folder !== null;

  useEffect(() => {
    if (projectId === null || !ready) {
      return;
    }

    void mcpServices.runtime.activate(projectId, JSON.parse(signature) as readonly McpServerConfig[]);
  }, [mcpServices, projectId, ready, signature]);

  useEffect(() => () => {
    void mcpServices.runtime.deactivate();
  }, [mcpServices]);

  useEffect(() => mcpServices.runtime.subscribe(onSnapshot), [mcpServices, onSnapshot]);
}
