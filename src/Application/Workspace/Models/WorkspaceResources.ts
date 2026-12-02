import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";

import { WORKSPACE_CONFIG } from "../Config/WorkspaceConfig";
import type { WorkspaceSkill } from "../Interfaces/WorkspaceSkill";
import { SkillFrontmatter } from "./SkillFrontmatter";
import { WorkspacePaths } from "./WorkspacePaths";

/** A project's skill hides a global one of the same name. Missing files are not errors. */
export class WorkspaceResources
{
  private readonly port: Pick<WorkspacePort, "listFolder" | "readWorkspaceText" | "pathInfo">;

  constructor(port: Pick<WorkspacePort, "listFolder" | "readWorkspaceText" | "pathInfo">)
  {
    this.port = port;
  }

  async instructions(folder: string): Promise<{ readonly file: string; readonly text: string } | null>
  {
    for (const name of WORKSPACE_CONFIG.instructionFiles) {
      const path = WorkspacePaths.resolve(folder, folder, name);

      try {
        const file = await this.port.readWorkspaceText(path);

        if (!file.binary && file.content.trim().length > 0) {
          return { file: name, text: file.content.slice(0, WORKSPACE_CONFIG.maxInstructionChars).trim() };
        }
      } catch {
        // Not there: try the next name.
      }
    }

    return null;
  }

  async skills(folder: string, home: string): Promise<readonly WorkspaceSkill[]>
  {
    const local = folder === home ? [] : await this.skillsIn(folder, "project");
    const global = await this.skillsIn(home, "global");
    const names = new Set(local.map((skill) => skill.name));

    return [...local, ...global.filter((skill) => !names.has(skill.name))];
  }

  private async skillsIn(root: string, scope: WorkspaceSkill["scope"]): Promise<readonly WorkspaceSkill[]>
  {
    const skills: WorkspaceSkill[] = [];

    for (const relative of WORKSPACE_CONFIG.skillFolders) {
      const folder = WorkspacePaths.resolve(root, root, relative);

      try {
        if ((await this.port.pathInfo(folder)).kind !== "dir") {
          continue;
        }

        const listing = await this.port.listFolder(folder, { depth: 1, limit: 500 });

        for (const entry of listing.entries.filter((candidate) => candidate.kind === "dir")) {
          const path = WorkspacePaths.resolve(folder, root, `${entry.path}/SKILL.md`);
          const skill = await this.read(path, entry.path, scope);

          if (skill !== null && !skills.some((known) => known.name === skill.name)) {
            skills.push(skill);
          }
        }
      } catch (error) {
        console.warn(`[droppy] skills in ${folder} could not be read`, error);
      }
    }

    return skills;
  }

  private async read(path: string, folderName: string, scope: WorkspaceSkill["scope"]): Promise<WorkspaceSkill | null>
  {
    try {
      const file = await this.port.readWorkspaceText(path);
      const fields = SkillFrontmatter.read(file.content);
      const name = fields.name ?? folderName;
      const description = fields.description ?? "";

      return description.length === 0 ? null : { name, description, path, scope };
    } catch {
      return null;
    }
  }
}
