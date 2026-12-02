import type { WorkspaceFileKind } from "../Types/WorkspaceFileKind";

/** The native `WORKSPACE_FILE_TYPES` mirrors the list. */
export interface WorkspaceFileType
{
  readonly extension: string;
  /** Other extensions a picked or dropped file may carry. */
  readonly aliases: readonly string[];
  readonly mediaType: string;
  readonly kind: WorkspaceFileKind;
}
