import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

/**
 * `update` takes the whole changed view; what differs is written to the app index as one change, and the revision grows
 * by one.
 */
export interface ProjectFileAccessor
{
  get(): ProjectFile;
  /** @throws {Error} When the index did not take the change. */
  update(next: ProjectFile, summary: string): Promise<void>;
}
