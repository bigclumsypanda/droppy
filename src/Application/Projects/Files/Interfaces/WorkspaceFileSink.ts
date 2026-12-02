import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

import type { PendingWorkspaceFileUpload } from "./PendingWorkspaceFileUpload";

/**
 * All attachments of one message go together. An upload comes back null when the project did not take it; the user has
 * then been told why and that the message was not sent.
 */
export interface WorkspaceFileSink
{
  add(uploads: readonly PendingWorkspaceFileUpload[]): Promise<readonly (WorkspaceFile | null)[]>;
}
