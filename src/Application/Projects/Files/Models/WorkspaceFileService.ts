import type { StagedProjectFile } from "@/Application/Ports/Interfaces/StagedProjectFile";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { WorkspaceFileEdits } from "@/Domain/Project/Models/WorkspaceFileEdits";

import { EnglishCount } from "@/Shared/Lib/Models/EnglishCount";
import type { ProjectFileAccessor } from "../../ProjectFiles/Interfaces/ProjectFileAccessor";
import type { WorkspaceFileAddResult } from "../Interfaces/WorkspaceFileAddResult";
import type { WorkspaceFileAlignedAddResult } from "../Interfaces/WorkspaceFileAlignedAddResult";
import type { WorkspaceFileUpload } from "../Interfaces/WorkspaceFileUpload";
import type { WorkspaceFilePort } from "../Types/WorkspaceFilePort";

/**
 * Files are kept natively first (checked by content, bytes by hash), then added to the project's list as one change per
 * batch. Every change is written as it is made.
 */
export class WorkspaceFileService
{
  private readonly accessor: ProjectFileAccessor;

  private readonly port: WorkspaceFilePort;

  private readonly stored: (sha256s: readonly string[]) => void;

  /** `stored` hears the contents every add kept, also those the project held already. */
  constructor(accessor: ProjectFileAccessor, port: WorkspaceFilePort, stored: (sha256s: readonly string[]) => void = () => undefined)
  {
    this.accessor = accessor;
    this.port = port;
    this.stored = stored;
  }

  list(): readonly WorkspaceFile[]
  {
    return this.accessor.get().files;
  }

  /** Null when the user cancels. */
  async pick(): Promise<WorkspaceFileAddResult | null>
  {
    const projectId = this.accessor.get().id;
    const picked = await this.port.stagePickedFiles();

    if (picked === null) {
      return null;
    }

    return this.commit(projectId, picked.files, picked.rejected);
  }

  async addDropped(paths: readonly string[]): Promise<WorkspaceFileAddResult>
  {
    const projectId = this.accessor.get().id;
    const dropped = await this.port.stageDroppedFiles(paths);

    return this.commit(projectId, dropped.files, dropped.rejected);
  }

  currentProjectId(): string
  {
    return this.accessor.get().id;
  }

  /**
   * Each upload is refused alone when staging does not take it. `projectId` binds the add to the project that asked:
   * when another one is active by the time the files are staged, nothing is added.
   */
  async add(uploads: readonly WorkspaceFileUpload[], projectId: string = this.currentProjectId()): Promise<WorkspaceFileAddResult>
  {
    const { result } = await this.addAligned(uploads, projectId);

    return result;
  }

  /**
   * Null per refused upload, or all null when another project opened meanwhile or `proceed` says no right before the
   * commit; in upload order.
   *
   * @throws {WorkspaceFileError} When the project would hold too many files or bytes.
   */
  async addEach(uploads: readonly WorkspaceFileUpload[], projectId: string = this.currentProjectId(), proceed: () => boolean = () => true): Promise<WorkspaceFileAlignedAddResult>
  {
    const { staged, result } = await this.addAligned(uploads, projectId, proceed);
    let next = 0;

    const files = staged.map((entry) => {
      if (entry === null) {
        return null;
      }

      const file = result.added[next] ?? null;

      next += 1;

      return file;
    });

    return { files, rejected: result.rejected };
  }

  /** @throws {WorkspaceFileError} When the name is empty, unsafe, of another type or taken. */
  async rename(id: string, name: string): Promise<void>
  {
    await this.accessor.update(WorkspaceFileEdits.rename(this.accessor.get(), id, name), `Rename file ${id}`);
  }

  /** One change; ids the project does not hold are ignored. */
  async remove(ids: readonly string[]): Promise<void>
  {
    const project = this.accessor.get();
    const held = ids.filter((id) => project.files.some((file) => file.id === id));

    if (held.length === 0) {
      return;
    }

    await this.accessor.update(WorkspaceFileEdits.remove(project, held), `Remove ${held.length === 1 ? `file ${held[0]}` : `${held.length} files`}`);
  }

  /** One change; files the project holds are ignored. */
  async restore(files: readonly WorkspaceFile[]): Promise<void>
  {
    const project = this.accessor.get();
    const restored = files.reduce((next, file) => WorkspaceFileEdits.restore(next, file), project);

    if (restored !== project) {
      await this.accessor.update(restored, `Restore ${files.length === 1 ? `file ${files[0]?.id}` : `${files.length} files`}`);
    }
  }

  read(file: WorkspaceFile): Promise<Uint8Array>
  {
    return this.port.readStoredFile(file.sha256);
  }

  /** False when the user cancels. */
  saveCopy(file: WorkspaceFile): Promise<boolean>
  {
    return this.port.exportStoredFile(file.sha256, file.name);
  }

  private async addAligned(
    uploads: readonly WorkspaceFileUpload[],
    projectId: string,
    proceed: () => boolean = () => true,
  ): Promise<{ readonly staged: readonly (StagedProjectFile | null)[]; readonly result: WorkspaceFileAddResult }>
  {
    const staged: (StagedProjectFile | null)[] = [];
    const rejected: string[] = [];

    for (const upload of uploads) {
      try {
        staged.push(await this.port.stageFileBytes(upload.name, upload.bytes));
      } catch (error) {
        staged.push(null);
        rejected.push(error instanceof Error ? error.message : `${upload.name}: ${String(error)}`);
      }
    }

    const taken = staged.filter((entry): entry is StagedProjectFile => entry !== null);

    // Asked again after staging's round trip: a cancelled caller adds nothing.
    if (!proceed()) {
      return { staged: staged.map(() => null), result: { added: [], rejected } };
    }

    return { staged, result: await this.commit(projectId, taken, rejected) };
  }

  /**
   * Another project opened meanwhile gets nothing.
   *
   * @throws {WorkspaceFileError} When the project would hold too many files or bytes.
   */
  private async commit(projectId: string, staged: readonly StagedProjectFile[], rejected: readonly string[]): Promise<WorkspaceFileAddResult>
  {
    const project = this.accessor.get();

    if (staged.length > 0) {
      this.stored(staged.map((file) => file.sha256));
    }

    if (project.id !== projectId || staged.length === 0) {
      return { added: [], rejected };
    }

    const incoming = staged.map((file) => ({ name: file.suggestedName, mediaType: file.mediaType, sizeBytes: file.size, sha256: file.sha256 }));
    const addition = WorkspaceFileEdits.add(project, incoming, new Date().toISOString());

    if (addition.project.files.length !== project.files.length) {
      await this.accessor.update(addition.project, `Added ${EnglishCount.of(staged.length, "file")}`);
    }

    return { added: addition.files, rejected };
  }
}
