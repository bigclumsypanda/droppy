import type { ProjectRunContext } from "@/Application/Agents/Interfaces/ProjectRunContext";
import type { OpenProjectState } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectState";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

export class ProjectRunContextFactory
{
  static create(project: ProjectFile, coordinator: () => OpenProjectState | null): ProjectRunContext
  {
    return {
      projectId: project.id,
      projectName: project.name,
      projectRevision: coordinator()?.revision ?? 0,
      coordinator,
    };
  }
}
