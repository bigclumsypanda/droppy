import { RESERVED_COMMAND_NAMES } from "@/Application/Agents/Config/PromptCommands";
import type { PromptCommand } from "@/Application/Agents/Interfaces/PromptCommand";
import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";

import { WORKSPACE_CONFIG } from "../Config/WorkspaceConfig";
import { SkillFrontmatter } from "./SkillFrontmatter";
import { WorkspacePaths } from "./WorkspacePaths";

/** A project's command wins over the home folder's of the same name; Droppy's own commands win over both. */
export class WorkspaceCommands
{
  private readonly port: Pick<WorkspacePort, "pathInfo" | "listFolder" | "readWorkspaceText">;

  constructor(port: Pick<WorkspacePort, "pathInfo" | "listFolder" | "readWorkspaceText">)
  {
    this.port = port;
  }

  async commands(folder: string, home: string): Promise<readonly PromptCommand[]>
  {
    const local = folder === home ? [] : await this.commandsIn(folder, "project");
    const global = await this.commandsIn(home, "global");
    const names = new Set(local.map((command) => command.name));

    return [...local, ...global.filter((command) => !names.has(command.name))];
  }

  static parse(text: string, name: string, source: "project" | "global", path: string): PromptCommand | null
  {
    const unmarked = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
    const body = unmarked.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/u, "").trim();

    return body.length === 0 ? null : { name, description: SkillFrontmatter.read(text).description ?? "", template: body, source, path };
  }

  private async commandsIn(root: string, source: "project" | "global"): Promise<readonly PromptCommand[]>
  {
    const commands: PromptCommand[] = [];

    for (const relative of WORKSPACE_CONFIG.commandFolders) {
      const folder = WorkspacePaths.resolve(root, root, relative);

      try {
        if ((await this.port.pathInfo(folder)).kind !== "dir") {
          continue;
        }

        const listing = await this.port.listFolder(folder, { depth: 1, limit: 500 });

        for (const entry of listing.entries.filter((candidate) => candidate.kind === "file" && /\.md$/iu.test(candidate.path))) {
          const name = WorkspacePaths.baseName(entry.path).replace(/\.md$/iu, "");

          if (!/^[A-Za-z0-9][\w-]*$/u.test(name) || RESERVED_COMMAND_NAMES.has(name) || commands.some((known) => known.name === name)) {
            continue;
          }

          const path = WorkspacePaths.resolve(folder, root, entry.path);
          const command = WorkspaceCommands.parse((await this.port.readWorkspaceText(path)).content, name, source, path);

          if (command !== null) {
            commands.push(command);
          }
        }
      } catch (error) {
        console.warn(`[droppy] commands in ${folder} could not be read`, error);
      }
    }

    return commands;
  }
}
