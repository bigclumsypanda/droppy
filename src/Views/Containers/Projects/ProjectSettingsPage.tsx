import { FileText, FolderCog, FolderOpen } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { RemoteMcpSnapshot } from "@/Application/Mcp/Interfaces/RemoteMcpSnapshot";
import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";
import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import { WorkspacePaths } from "@/Application/Workspace/Models/WorkspacePaths";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { PageSection } from "@/Views/Components/App/PageSection";
import { Button } from "@/Views/Components/Ui/button";
import { WorkspacePage } from "@/Views/Components/Workspace/Page/WorkspacePage";
import type { ChatWorkspace } from "@/Views/Hooks/App/Interfaces/ChatWorkspace";

import { useProjectStatusNotices } from "../../Hooks/Projects/useProjectStatusNotices";
import { useWorkspaceTextFile } from "../../Hooks/Projects/useWorkspaceTextFile";
import { ProjectNameField } from "./ProjectNameField";
import { ProjectStatusMessages } from "./ProjectStatusMessages";
import { TextFileEditorPanel } from "./TextFileEditorPanel";
import type { BuiltInSkillSwitches } from "./Types/BuiltInSkillSwitches";
import { WorkspaceResourcesSections } from "./WorkspaceResourcesSections";

export interface ProjectSettingsPageProps
{
  readonly projectFile: ProjectFile;
  readonly projectFiles: OpenProjectFileService;
  readonly workspace: ChatWorkspace;
  readonly builtInSkills: BuiltInSkillSwitches;
  readonly port: WorkspacePort;
  readonly mcp: RemoteMcpSnapshot;
  readonly onSignIn: (serverId: string) => Promise<unknown>;
  readonly home: boolean;
  /** A project made before projects were folders gets one once; a project's folder is never changed. */
  readonly onChooseFolder: () => void;
  readonly onError: (error: unknown) => void;
}

export function ProjectSettingsPage(properties: ProjectSettingsPageProps)
{
  const { projectFile, projectFiles, workspace, builtInSkills, port, mcp, onSignIn, home, onError } = properties;
  const { t } = useTranslation("project");
  const status = useProjectStatusNotices();
  const folder = workspace.folder;
  const instructionsPath = folder === null ? null : WorkspacePaths.resolve(folder, folder, workspace.instructions?.file ?? "AGENTS.md");
  const instructions = useWorkspaceTextFile(port, instructionsPath, workspace.refresh);

  return (
    <WorkspacePage
      layout="sections"
      header={{
        title: home ? t("workspace.homeTitle") : <ProjectNameField projectFile={projectFile} projectFiles={projectFiles} onNotice={status.showNotice} />,
        description: t("workspace.description"),
        icon: FolderCog,
      }}
      footer={<ProjectStatusMessages status={status} />}
      testId="project-settings-panel"
      underTabs
    >
      <PageSection
        title={t("workspace.folderTitle")}
        description={home ? t("workspace.homeFolderHint") : t("workspace.folderHint")}
        icon={FolderOpen}
        actions={
          <>
            {!home && projectFile.folder === null && <Button type="button" variant="outline" size="sm" onClick={properties.onChooseFolder}>{t("workspace.chooseFolder")}</Button>}
            <Button type="button" variant="outline" size="sm" disabled={folder === null} onClick={() => folder !== null && void port.openPath(folder).catch(onError)}>
              {t("workspace.openFolder")}
            </Button>
          </>
        }
      >
        <code className="truncate rounded-md bg-muted px-2 py-1.5 font-mono text-xs" title={folder ?? ""} data-testid="project-folder-path">{folder ?? "…"}</code>
        {!home && projectFile.folder === null && <p className="text-xs text-muted-foreground">{t("workspace.noFolderYet")}</p>}
      </PageSection>
      <PageSection
        title={t("workspace.instructionsTitle")}
        description={t("workspace.instructionsHint", { file: workspace.instructions?.file ?? "AGENTS.md" })}
        icon={FileText}
        testId="project-instructions"
      >
        <TextFileEditorPanel
          editor={instructions}
          kind="markdown"
          label={t("workspace.instructionsTitle")}
          placeholder={t("workspace.instructionsPlaceholder")}
          className="max-h-[28rem] overflow-auto"
        />
      </PageSection>
      <WorkspaceResourcesSections workspace={workspace} builtInSkills={builtInSkills} port={port} mcp={mcp} onSignIn={onSignIn} scope={home ? "global" : "all"} onError={onError} />
    </WorkspacePage>
  );
}
