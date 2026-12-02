import type { ProjectSummary } from "@/Application/Projects/Library/Interfaces/ProjectSummary";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

export interface ProjectLibraryView
{
  readonly projects: readonly ProjectSummary[];
  /** Null only while the library first loads. */
  readonly active: ProjectFile | null;
  readonly revision: number;
}
