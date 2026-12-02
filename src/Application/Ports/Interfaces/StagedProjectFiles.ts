import type { StagedProjectFile } from "./StagedProjectFile";

export interface StagedProjectFiles
{
  readonly files: readonly StagedProjectFile[];
  readonly rejected: readonly string[];
}
