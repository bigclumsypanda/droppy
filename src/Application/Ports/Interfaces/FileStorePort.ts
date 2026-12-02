import type { StagedProjectFile } from "./StagedProjectFile";
import type { StagedProjectFiles } from "./StagedProjectFiles";

/**
 * Kept natively by SHA-256. Keeping bytes does not change a project: its file list naming the hash does. Bytes never
 * travel as JSON.
 */
export interface FileStorePort
{
  /** Null when the user cancels. */
  stagePickedFiles(): Promise<StagedProjectFiles | null>;
  /** By the paths the window's last native drop reported; other paths are refused. */
  stageDroppedFiles(paths: readonly string[]): Promise<StagedProjectFiles>;
  stageFileBytes(name: string, bytes: Uint8Array): Promise<StagedProjectFile>;
  readStoredFile(sha256: string): Promise<Uint8Array>;
  /** False when the user cancels. */
  exportStoredFile(sha256: string, name: string): Promise<boolean>;
  /** Removes every kept file `keep` does not name; answers how many went. */
  sweepStoredFiles(keep: readonly string[]): Promise<number>;
}
