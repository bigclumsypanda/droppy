import type { ProjectFileToolDependencies } from "@/Application/Agents/Interfaces/ProjectFileToolDependencies";
import type { ComposerDraftPart } from "@/Application/Chat/Mentions/Types/ComposerDraftPart";
import type { FilesPagePreference } from "@/Application/Preferences/Interfaces/FilesPagePreference";
import type { PictureTranscoder } from "@/Application/Projects/Files/Interfaces/PictureTranscoder";
import type { WorkspaceFileSink } from "@/Application/Projects/Files/Interfaces/WorkspaceFileSink";
import type { WorkspaceFileService } from "@/Application/Projects/Files/Models/WorkspaceFileService";
import type { WorkspaceFileReading } from "@/Application/Projects/Files/Types/WorkspaceFileReading";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import type { WorkspaceFileThumbnailCache } from "@/Views/Models/Files/WorkspaceFileThumbnailCache";

export interface WorkspaceFilesController
{
  /** Null while no project is open. */
  readonly service: WorkspaceFileService | null;
  /** Into PNG, for formats the library does not hold (results of project MCP servers, downloads). */
  readonly transcoder: PictureTranscoder;
  readonly read: (file: WorkspaceFile, part: number) => Promise<WorkspaceFileReading>;
  /** Loaded once; null while no project is open. */
  readonly thumbnails: WorkspaceFileThumbnailCache | null;
  /** Null while no project is open. */
  readonly addDropped: ((paths: readonly string[]) => Promise<void>) | null;
  /** Null while no project is open or attachments are kept out of the files. */
  readonly sink: () => WorkspaceFileSink | null;
  /** Null while no project is open. */
  readonly toolDependencies: () => ProjectFileToolDependencies | null;
  /** Null when the composer unmounts. */
  readonly registerComposerDraft: (insert: ((parts: readonly ComposerDraftPart[]) => void) | null) => void;
  /** Held until a composer registers. */
  readonly mention: (file: WorkspaceFile) => void;
  /** Held until a composer registers. */
  readonly draft: (parts: readonly ComposerDraftPart[]) => void;
  readonly pagePreference: FilesPagePreference;
  readonly changePagePreference: (patch: Partial<FilesPagePreference>) => void;
}
