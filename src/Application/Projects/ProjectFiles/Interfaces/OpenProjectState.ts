import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

export interface OpenProjectState
{
  /** Grows on every change: what `baseRevision` and stale checks compare. */
  readonly revision: number;
  readonly state: ProjectFile;
  /** The tool executor's hook. */
  markExternalRead(): void;
}
