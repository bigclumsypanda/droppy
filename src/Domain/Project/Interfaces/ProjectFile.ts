import type { ProjectId } from "../Types/ProjectId";
import type { ProjectAgentConfiguration } from "./ProjectAgentConfiguration";
import type { WorkspaceFile } from "./WorkspaceFile";

/** `id` stays the same whatever the project is called, so its chats stay with it. */
export interface ProjectFile
{
  readonly id: ProjectId;
  readonly name: string;
  readonly createdAt: string;
  /** ISO time of the last change seen in this session (the creation time before the first). */
  readonly updatedAt: string;
  readonly agentConfiguration: ProjectAgentConfiguration;
  /** Oldest first. */
  readonly files: readonly WorkspaceFile[];
  /** The sidebar's picture for the project. */
  readonly coverFileId: string | null;
  /** Absolute; null while none is chosen, and the project works in the home directory. */
  readonly folder: string | null;
}
