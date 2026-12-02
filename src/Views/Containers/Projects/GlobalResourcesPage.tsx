import { BookMarked, Plug } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { RemoteMcpSnapshot } from "@/Application/Mcp/Interfaces/RemoteMcpSnapshot";
import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";
import { WorkspacePage } from "@/Views/Components/Workspace/Page/WorkspacePage";
import type { ChatWorkspace } from "@/Views/Hooks/App/Interfaces/ChatWorkspace";

import type { BuiltInSkillSwitches } from "./Types/BuiltInSkillSwitches";
import { WorkspaceResourcesSections } from "./WorkspaceResourcesSections";

export function GlobalResourcesPage(properties: {
  readonly only: "skills" | "servers";
  readonly workspace: ChatWorkspace;
  readonly builtInSkills: BuiltInSkillSwitches;
  readonly port: WorkspacePort;
  readonly mcp: RemoteMcpSnapshot;
  readonly onSignIn: (serverId: string) => Promise<unknown>;
  readonly onError: (error: unknown) => void;
})
{
  const { t } = useTranslation("project");
  const skills = properties.only === "skills";

  return (
    <WorkspacePage
      layout="sections"
      header={{ title: t(skills ? "workspace.skillsTitle" : "workspace.serversTitle"), description: t("workspace.globalHint"), icon: skills ? BookMarked : Plug }}
      testId={skills ? "global-skills-page" : "global-servers-page"}
    >
      <WorkspaceResourcesSections
        workspace={properties.workspace}
        builtInSkills={properties.builtInSkills}
        port={properties.port}
        mcp={properties.mcp}
        onSignIn={properties.onSignIn}
        scope="global"
        only={properties.only}
        onError={properties.onError}
      />
    </WorkspacePage>
  );
}
