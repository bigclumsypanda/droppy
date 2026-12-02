import type { DroppyBoundTool } from "../Interfaces/DroppyBoundTool";
import type { ScopedToolSetDependencies } from "../Interfaces/ScopedToolSetDependencies";
import type { ExperimentalAgentFeatures } from "../Models/ExperimentalAgentFeatures";
import { ClipboardTool } from "./Desktop/ClipboardTool";
import { DesktopToolSet } from "./Desktop/DesktopToolSet";
import { ProjectFileToolFactory } from "./ProjectFileToolFactory";
import { BuiltInSkillTool } from "./Skills/BuiltInSkillTool";
import { WorkspaceToolSet } from "./Workspace/WorkspaceToolSet";

/** The chat adds its own tools on top, never replaces these. Experiment tools only while their switch is on. */
export class AgentToolSetFactory
{
  static scoped(dependencies: ScopedToolSetDependencies, experiments?: ExperimentalAgentFeatures): readonly DroppyBoundTool[]
  {
    const workspace = dependencies.workspace;
    const background = workspace?.background === undefined ? undefined : { background: workspace.background, chatId: dependencies.scope.chatId };

    return [
      BuiltInSkillTool.create(dependencies.skillsOff),
      ...(dependencies.projectFiles === undefined ? [] : ProjectFileToolFactory.create(dependencies.projectFiles)),
      ...(workspace === undefined ? [] : WorkspaceToolSet.create(workspace.tools, workspace.windows, background)),
      ...(dependencies.workspace?.desktop === undefined ? [] : [...new DesktopToolSet(dependencies.workspace.desktop).create(), ClipboardTool.create(dependencies.workspace.desktop)]),
      ...(experiments?.tools(dependencies) ?? []),
    ];
  }
}
