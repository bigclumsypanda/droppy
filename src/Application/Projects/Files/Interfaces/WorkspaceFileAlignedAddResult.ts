import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

/** In upload order; null when refused. */
export interface WorkspaceFileAlignedAddResult
{
  readonly files: readonly (WorkspaceFile | null)[];
  readonly rejected: readonly string[];
}
