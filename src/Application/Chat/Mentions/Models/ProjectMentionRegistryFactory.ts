import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";

import { FileMentionProvider } from "./FileMentionProvider";
import { MentionProviderRegistry } from "./MentionProviderRegistry";

export class ProjectMentionRegistryFactory
{
  static create(project: ProjectFile): MentionProviderRegistry
  {
    return new MentionProviderRegistry([
      new FileMentionProvider(project.files.map((file) => ({ id: file.id, projectId: project.id, name: file.name, kind: WorkspaceFiles.typeOf(file)?.kind ?? "document" }))),
    ]);
  }
}
