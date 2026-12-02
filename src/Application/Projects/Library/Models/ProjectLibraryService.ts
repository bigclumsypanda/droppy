import type { DocumentAgentRuntimeKind } from "@/Application/Agents/Types/DocumentAgentRuntimeKind";
import type { ProjectRepository } from "@/Application/Persistence/Interfaces/ProjectRepository";
import type { ProjectAgentConfiguration } from "@/Domain/Project/Interfaces/ProjectAgentConfiguration";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { ProjectIdFactory } from "@/Domain/Project/Models/ProjectIdFactory";

import { HOME_PROJECT_IDS } from "../Config/HomeProject";
import type { ProjectLibrary } from "../Interfaces/ProjectLibrary";
import type { ProjectSummary } from "../Interfaces/ProjectSummary";
import { ActiveProject } from "./ActiveProject";
import { ProjectRecordCodec } from "./ProjectRecordCodec";

export class ProjectLibraryService implements ProjectLibrary
{
  readonly active: ActiveProject;
  private readonly repository: ProjectRepository;
  private readonly now: () => string;
  private readonly listeners = new Set<() => void>();
  private opening: Promise<ProjectFile> | null = null;

  constructor(repository: ProjectRepository, now: () => string = () => new Date().toISOString())
  {
    this.repository = repository;
    this.now = now;
    this.active = new ActiveProject(repository, now);
  }

  async list(): Promise<readonly ProjectSummary[]>
  {
    const records = await this.repository.list();

    return records.map((record) => ({
      id: record.id,
      name: record.name,
      fileCount: ProjectRecordCodec.fileHashes(record.files)?.length ?? 0,
      updatedAt: record.updatedAt,
      folder: record.folder,
      home: this.isHome(record.id),
      runtime: ProjectRecordCodec.runtime(record),
    }));
  }

  isHome(id: string): boolean
  {
    return Object.values(HOME_PROJECT_IDS).includes(id);
  }

  async open(id: string): Promise<ProjectFile>
  {
    const current = this.active.current();

    if (current?.id === id) {
      return current;
    }

    const record = await this.repository.get(id);

    if (record === null) {
      throw new Error(`there is no project ${id}`);
    }

    const at = this.now();
    await this.repository.markOpened(id, at);
    this.active.activate({ ...record, openedAt: at });
    this.changed();

    return this.active.current()!;
  }

  openLatest(homeName: string, runtime: DocumentAgentRuntimeKind = "pi"): Promise<ProjectFile>
  {
    // One at a time: two callers at once (a remounted view) must not both create a home scope.
    const opening = (this.opening ?? Promise.resolve(null)).catch(() => null).then(async () => {
      await this.ensureHome(homeName, runtime);

      // The list is in the user's order; the project of this runtime opened last is the one to come back to.
      const latest = [...await this.repository.list()]
        .filter((record) => ProjectRecordCodec.runtime(record) === runtime)
        .sort((a, b) => (b.openedAt ?? b.createdAt).localeCompare(a.openedAt ?? a.createdAt))[0]!;

      return this.open(latest.id);
    });

    this.opening = opening;

    return opening;
  }

  async create(name: string, folder: string | null = null, runtime: DocumentAgentRuntimeKind = "pi"): Promise<ProjectFile>
  {
    const project = ProjectRecordCodec.blank(this.now(), ProjectIdFactory.create(), name, folder);

    await this.repository.insert(ProjectRecordCodec.encode(project, 0, null, runtime));

    return this.open(project.id);
  }

  async setFolder(id: string, folder: string | null): Promise<void>
  {
    const record = await this.repository.get(id);

    if (record === null || record.folder === folder || this.isHome(id)) {
      return;
    }

    const written = { ...record, folder, updatedAt: this.now(), revision: record.revision + 1 };

    if (!await this.repository.update(written, record.revision)) {
      throw new Error("the project changed meanwhile; try again");
    }

    this.active.reload(written);
    this.changed();
  }

  async setDisabledTools(id: string, disabled: readonly string[]): Promise<void>
  {
    await this.configure(id, { disabledTools: ProjectRecordCodec.disabledTools(disabled) });
  }

  async setMutedMcpServers(id: string, muted: readonly string[]): Promise<void>
  {
    await this.configure(id, { mutedMcpServers: ProjectRecordCodec.mutedMcpServers(muted) });
  }

  private async configure(id: string, patch: Partial<Pick<ProjectAgentConfiguration, "disabledTools" | "mutedMcpServers">>): Promise<void>
  {
    const record = await this.repository.get(id);

    if (record === null) {
      return;
    }

    const configuration = ProjectRecordCodec.decode(record).agentConfiguration;
    const next = { ...configuration, ...patch };

    if (JSON.stringify(next) === JSON.stringify(configuration)) {
      return;
    }

    const written = {
      ...record,
      agentConfiguration: JSON.stringify(next),
      updatedAt: this.now(),
      revision: record.revision + 1,
    };

    if (!await this.repository.update(written, record.revision)) {
      throw new Error("the project changed meanwhile; try again");
    }

    this.active.reload(written);
    this.changed();
  }

  async reorder(ids: readonly string[]): Promise<void>
  {
    await this.repository.reorder(ids);
    this.changed();
  }

  private async ensureHome(name: string, runtime: DocumentAgentRuntimeKind): Promise<void>
  {
    const id = HOME_PROJECT_IDS[runtime];

    if (await this.repository.get(id) === null) {
      await this.repository.insert(ProjectRecordCodec.encode(ProjectRecordCodec.blank(this.now(), id, name, null), 0, null, runtime));
      this.changed();
    }
  }

  async rename(id: string, name: string): Promise<void>
  {
    const record = await this.repository.get(id);

    if (record === null) {
      return;
    }

    const cleaned = ProjectRecordCodec.cleanName(name);

    if (cleaned === record.name) {
      return;
    }

    const written = { ...record, name: cleaned, updatedAt: this.now(), revision: record.revision + 1 };

    if (!await this.repository.update(written, record.revision)) {
      throw new Error("the project changed meanwhile; try again");
    }

    this.active.reload(written);
    this.changed();
  }

  async remove(id: string): Promise<void>
  {
    const records = await this.repository.list();

    if (this.isHome(id)) {
      throw new Error("the chats with no project cannot be deleted as a project");
    }

    const removed = records.find((record) => record.id === id);

    // The project opened instead is of the same runtime: its home scope at the least.
    const next = records.find((record) => record.id !== id && removed !== undefined && ProjectRecordCodec.runtime(record) === ProjectRecordCodec.runtime(removed))
      ?? records.find((record) => record.id !== id);

    if (next === undefined) {
      throw new Error("the last project cannot be deleted");
    }

    await this.repository.remove(id);

    if (this.active.current()?.id === id) {
      await this.open(next.id);
    }

    this.changed();
  }

  async referencedFiles(): Promise<ReadonlySet<string> | null>
  {
    const kept = new Set<string>();

    for (const files of await this.repository.fileLists()) {
      const hashes = ProjectRecordCodec.fileHashes(files);

      // A list that cannot be read could name anything: sweep nothing rather than lose its files.
      if (hashes === null) {
        return null;
      }

      hashes.forEach((hash) => kept.add(hash));
    }

    return kept;
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }

  private changed(): void
  {
    for (const listener of [...this.listeners]) {
      listener();
    }
  }
}
