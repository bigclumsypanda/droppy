import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";
import { WorkspaceCommands } from "@/Application/Workspace/Models/WorkspaceCommands";
import { WorkspaceMcpConfig } from "@/Application/Workspace/Models/WorkspaceMcpConfig";
import { WorkspaceResources } from "@/Application/Workspace/Models/WorkspaceResources";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

import type { ChatWorkspace } from "./Interfaces/ChatWorkspace";

const EMPTY: Omit<ChatWorkspace, "refresh" | "place"> = { home: null, scratch: null, folder: null, instructions: null, skills: [], mcpServers: [], commands: [] };

/**
 * The home directory stands in for the chats with no project and for a project made before folders. Read again when
 * the project changes, when the window regains focus (the user may have edited a file) and on `refresh`.
 */
export function useChatWorkspace(port: WorkspacePort, project: ProjectFile | null): ChatWorkspace
{
  const [state, setState] = useState(EMPTY);
  const [generation, setGeneration] = useState(0);
  const resources = useMemo(() => new WorkspaceResources(port), [port]);
  const mcp = useMemo(() => new WorkspaceMcpConfig(port), [port]);
  const userCommands = useMemo(() => new WorkspaceCommands(port), [port]);
  const homeRef = useRef<Promise<string> | null>(null);
  const scratchRef = useRef<Promise<string | null> | null>(null);
  const projectFolder = project?.folder ?? null;
  const placeRef = useRef<{ folder: string; home: string } | null>(null);

  const home = useCallback((): Promise<string> => {
    homeRef.current ??= port.homeFolder();

    return homeRef.current;
  }, [port]);

  // Asked once: the folder is the app's, the same for every project and chat.
  const scratch = useCallback((): Promise<string | null> => {
    scratchRef.current ??= port.scratchFolder().catch(() => null);

    return scratchRef.current;
  }, [port]);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const homeFolder = await home();
      const folder = projectFolder ?? homeFolder;
      placeRef.current = { folder, home: homeFolder };

      const [instructions, skills, mcpServers, commands, scratchFolder] = await Promise.all([
        resources.instructions(folder),
        resources.skills(folder, homeFolder),
        mcp.servers(folder, homeFolder),
        userCommands.commands(folder, homeFolder),
        scratch(),
      ]);

      if (!cancelled) {
        setState({ home: homeFolder, scratch: scratchFolder, folder, instructions, skills, mcpServers, commands });
      }
    })().catch((error: unknown) => console.warn("[droppy] the chat's folder could not be read", error));

    return () => {
      cancelled = true;
    };
  }, [home, mcp, projectFolder, resources, scratch, generation, userCommands]);

  useEffect(() => {
    const again = (): void => setGeneration((value) => value + 1);
    window.addEventListener("focus", again);

    return () => window.removeEventListener("focus", again);
  }, []);

  const refresh = useCallback(() => setGeneration((value) => value + 1), []);

  const place = useCallback(async (): Promise<{ readonly folder: string; readonly home: string }> => {
    const homeFolder = await home();

    return placeRef.current ?? { folder: projectFolder ?? homeFolder, home: homeFolder };
  }, [home, projectFolder]);

  return useMemo(() => ({ ...state, refresh, place }), [place, refresh, state]);
}
