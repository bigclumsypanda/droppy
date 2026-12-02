import type { ProjectRecord } from "./ProjectRecord";

export interface ProjectRepository
{
  /** The most recently opened first. */
  list(): Promise<readonly ProjectRecord[]>;
  get(id: string): Promise<ProjectRecord | null>;
  insert(record: ProjectRecord): Promise<void>;
  /** False (nothing written) when another change came first. */
  update(record: ProjectRecord, expectedRevision: number): Promise<boolean>;
  markOpened(id: string, at: string): Promise<void>;
  remove(id: string): Promise<void>;
  /** Those not named follow, the newest first. */
  reorder(ids: readonly string[]): Promise<void>;
  /** For sweeping unused bytes. */
  fileLists(): Promise<readonly string[]>;
}
