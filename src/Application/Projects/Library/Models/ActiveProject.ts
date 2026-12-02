import type { ProjectRecord } from "@/Application/Persistence/Interfaces/ProjectRecord";
import type { ProjectRepository } from "@/Application/Persistence/Interfaces/ProjectRepository";
import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import type { OpenProjectState } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectState";
import type { ProjectFileAccessor } from "@/Application/Projects/ProjectFiles/Interfaces/ProjectFileAccessor";
import type { ProjectRevisionEvent } from "@/Application/Projects/ProjectFiles/Interfaces/ProjectRevisionEvent";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

import { ProjectRecordCodec } from "./ProjectRecordCodec";

/**
 * Changes are written one at a time in the order asked; each checks the row's revision, so a change computed from an
 * older view never overwrites a newer one.
 */
export class ActiveProject implements OpenProjectFileService
{
  private readonly repository: ProjectRepository;
  private readonly now: () => string;
  private readonly listeners = new Set<(event: ProjectRevisionEvent) => void>();
  private project: ProjectFile | null = null;
  private record: ProjectRecord | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(repository: ProjectRepository, now: () => string = () => new Date().toISOString())
  {
    this.repository = repository;
    this.now = now;
  }

  get revision(): number
  {
    return this.record?.revision ?? 0;
  }

  current(): ProjectFile | null
  {
    return this.project;
  }

  coordinator(): OpenProjectState | null
  {
    const project = this.project;

    if (project === null) {
      return null;
    }

    const revision = this.revision;

    return { revision, state: project, markExternalRead: () => undefined };
  }

  accessor(): ProjectFileAccessor | null
  {
    if (this.project === null) {
      return null;
    }

    const id = this.project.id;

    return {
      get: () => {
        if (this.project?.id !== id) {
          throw new Error("this project is no longer the active one");
        }

        return this.project;
      },
      update: (next) => this.commit(id, next),
    };
  }

  subscribe(listener: (event: ProjectRevisionEvent) => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }

  activate(record: ProjectRecord | null): void
  {
    const previous = this.project;

    if (previous !== null && previous.id !== record?.id) {
      this.emit({ type: "project-closed", projectId: previous.id });
    }

    this.record = record;
    this.project = record === null ? null : ProjectRecordCodec.decode(record);

    if (record !== null && previous?.id !== record.id) {
      this.emit({ type: "project-opened", revision: record.revision, projectId: record.id });
    }
  }

  /** The row was written elsewhere (a rename from the list): take it over. */
  reload(record: ProjectRecord): void
  {
    if (this.project?.id === record.id) {
      this.record = record;
      this.project = ProjectRecordCodec.decode(record);
      this.emit({ type: "project-revision", revision: record.revision, source: "user" });
    }
  }

  private commit(id: string, next: ProjectFile): Promise<void>
  {
    const run = this.queue.then(async () => {
      const record = this.record;

      if (record === null || record.id !== id || this.project === null) {
        throw new Error("this project is no longer the active one");
      }

      const changed: ProjectFile = { ...next, id: this.project.id, createdAt: this.project.createdAt, updatedAt: this.now() };
      const written = ProjectRecordCodec.encode(changed, record.revision + 1, record.openedAt);

      if (!await this.repository.update(written, record.revision)) {
        throw new Error("the project changed meanwhile; read it again");
      }

      this.record = written;
      this.project = changed;
      this.emit({ type: "project-revision", revision: written.revision, source: "user" });
    });

    this.queue = run.catch(() => undefined);

    return run;
  }

  private emit(event: ProjectRevisionEvent): void
  {
    for (const listener of [...this.listeners]) {
      listener(event);
    }
  }
}
