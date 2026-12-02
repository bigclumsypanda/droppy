import { BUILT_IN_SKILLS } from "@/Application/Agents/Config/BuiltInSkills";
import type { AgentProjectResources } from "@/Application/Agents/Interfaces/AgentProjectResources";
import { BuiltInSkillSwitch } from "@/Application/Agents/Models/BuiltInSkillSwitch";
import { HOME_PROJECT_IDS } from "@/Application/Projects/Library/Config/HomeProject";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { ChatWorkspace } from "@/Views/Hooks/App/Interfaces/ChatWorkspace";

/** Dry, and changes only when the folder or those files do, so the prompt prefix stays cached. */
export class WorkspacePrompt
{
  /** `skillsOff`: built-in skills the user switched off, left out of the list. */
  static resources(workspace: ChatWorkspace, project: ProjectFile | null, skillsOff: readonly string[] = []): AgentProjectResources | null
  {
    if (workspace.folder === null) {
      return null;
    }

    const where = project === null || Object.values(HOME_PROJECT_IDS).includes(project.id) ? "no project (the user's home folder)" : `project "${project.name}"`;
    const lines = [`# Workspace`, `Folder: ${workspace.folder} (${where}). Relative paths in file tools and run_command start here.`];

    if (workspace.home !== null && workspace.home !== workspace.folder) {
      lines.push(`Home: ${workspace.home}`);
    }

    if (workspace.scratch !== null) {
      lines.push(
        `Scratch: ${workspace.scratch} is yours in every chat: scripts, notes for yourself, downloads and other temporary files go there, not in the user's folders. The app empties it when it starts and every six hours.`,
      );
    }

    return {
      description: lines.join("\n"),
      instructions: workspace.instructions === null ? "" : `# ${workspace.instructions.file}\n${workspace.instructions.text}`,
      // Droppy's own skills come first and keep their names: a folder's skill of the same name is not listed.
      skills: [
        ...BuiltInSkillSwitch.on(skillsOff).map((skill) => ({ name: skill.name, description: skill.description })),
        ...workspace.skills.filter((skill) => !BUILT_IN_SKILLS.some((own) => own.name === skill.name)).map((skill) => ({ name: skill.name, description: skill.description, path: skill.path })),
      ],
      loadSkill: () => Promise.resolve(null),
      readSkillResource: () => Promise.resolve(null),
    };
  }
}
