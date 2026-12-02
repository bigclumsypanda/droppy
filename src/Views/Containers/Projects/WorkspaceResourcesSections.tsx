import type { RemoteMcpSnapshot } from "@/Application/Mcp/Interfaces/RemoteMcpSnapshot";
import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";
import type { ChatWorkspace } from "@/Views/Hooks/App/Interfaces/ChatWorkspace";

import { McpServersSection } from "./McpServersSection";
import { SkillsSection } from "./SkillsSection";
import type { BuiltInSkillSwitches } from "./Types/BuiltInSkillSwitches";
import type { ResourceRoot } from "./Types/ResourceRoot";

/**
 * The project's entries win over global ones of the same name. `scope` narrows the lists to one level (`global` for
 * the rail's pages and the chats with no project).
 */
export function WorkspaceResourcesSections(properties: {
  readonly workspace: ChatWorkspace;
  readonly builtInSkills: BuiltInSkillSwitches;
  readonly port: WorkspacePort;
  readonly mcp: RemoteMcpSnapshot;
  readonly onSignIn: (serverId: string) => Promise<unknown>;
  readonly scope: "all" | "global";
  readonly only?: "skills" | "servers";
  readonly onError: (error: unknown) => void;
})
{
  const { workspace, builtInSkills, port, mcp, onSignIn, scope, only, onError } = properties;

  const roots: readonly ResourceRoot[] = [
    ...(scope === "all" && workspace.folder !== workspace.home && workspace.folder !== null ? [{ scope: "project" as const, root: workspace.folder }] : []),
    ...(workspace.home === null ? [] : [{ scope: "global" as const, root: workspace.home }]),
  ];

  const skills = workspace.skills.filter((skill) => scope === "all" || skill.scope === "global");
  const servers = workspace.mcpServers.filter((server) => scope === "all" || server.scope === "global");

  return (
    <>
      {only !== "servers" && <SkillsSection skills={skills} builtIn={builtInSkills} roots={roots} port={port} onChanged={workspace.refresh} onError={onError} />}
      {only !== "skills" && <McpServersSection servers={servers} roots={roots} port={port} mcp={mcp} onSignIn={onSignIn} onChanged={workspace.refresh} onError={onError} />}
    </>
  );
}
