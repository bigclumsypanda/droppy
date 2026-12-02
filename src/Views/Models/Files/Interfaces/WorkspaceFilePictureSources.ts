import type { WorkspaceFileReading } from "@/Application/Projects/Files/Types/WorkspaceFileReading";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

export interface WorkspaceFilePictureSources
{
  readonly read: (file: WorkspaceFile, part: number) => Promise<WorkspaceFileReading>;
  readonly readBytes: (file: WorkspaceFile) => Promise<Uint8Array>;
  /** Owned and released by the cache. */
  readonly objectUrl: (blob: Blob) => string;
  /** The same blob when it already fits. */
  readonly fit: (blob: Blob, maxSide: number) => Promise<Blob>;
}
