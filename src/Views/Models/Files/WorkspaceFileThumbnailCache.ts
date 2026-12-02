import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

import type { WorkspaceFilePictureUrls } from "./Interfaces/WorkspaceFilePictureUrls";
import type { WorkspaceFileThumbnail } from "./Interfaces/WorkspaceFileThumbnail";

/**
 * Loaded once per content and kept while the project is open (the tab may reopen, Undo may restore a file); object URLs
 * are released with the cache. A file whose bytes cannot be read is missing until its content is added again
 * (`restored`).
 */
export class WorkspaceFileThumbnailCache
{
  private readonly load: (file: WorkspaceFile) => Promise<WorkspaceFilePictureUrls | null>;
  private readonly listeners = new Set<() => void>();
  /** To load it again once restored. */
  private readonly requested = new Map<string, WorkspaceFile>();
  private readonly objectUrls = new Set<string>();
  private snapshot: ReadonlyMap<string, WorkspaceFileThumbnail> = new Map();
  private disposed = false;

  /** null for documents; rejects when the bytes are not on this computer. */
  constructor(load: (file: WorkspaceFile) => Promise<WorkspaceFilePictureUrls | null>)
  {
    this.load = load;
  }

  get(): ReadonlyMap<string, WorkspaceFileThumbnail>
  {
    return this.snapshot;
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }

  request(files: readonly WorkspaceFile[]): void
  {
    for (const file of files) {
      if (this.requested.has(file.sha256)) {
        continue;
      }

      this.requested.set(file.sha256, file);

      this.load(file).then(
        (urls) => this.settle(file.sha256, { url: urls?.url ?? null, tile: urls?.tile ?? null, missing: false }),
        () => this.settle(file.sha256, { url: null, tile: null, missing: true }),
      );
    }
  }

  /** null when its bytes are missing or it takes longer than `timeoutMs`. */
  whenLoaded(file: WorkspaceFile, timeoutMs: number): Promise<string | null>
  {
    return new Promise((resolve) => {
      let settled = false;
      let unsubscribe: () => void = () => undefined;

      const finish = (url: string | null): void => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          unsubscribe();
          resolve(url);
        }
      };

      const check = (): void => {
        const loaded = this.snapshot.get(file.sha256);

        if (loaded?.url !== null && loaded?.url !== undefined) {
          finish(loaded.url);
        } else if (loaded?.missing === true) {
          finish(null);
        }
      };

      const timer = setTimeout(() => finish(null), timeoutMs);

      unsubscribe = this.subscribe(check);
      this.request([file]);
      check();
    });
  }

  restored(sha256s: readonly string[]): void
  {
    const missing = sha256s.flatMap((sha256) => {
      const file = this.requested.get(sha256);

      return file !== undefined && this.snapshot.get(sha256)?.missing === true ? [file] : [];
    });

    for (const file of missing) {
      this.requested.delete(file.sha256);
    }

    this.request(missing);
  }

  track(url: string): string
  {
    if (this.disposed) {
      URL.revokeObjectURL(url);

      return url;
    }

    this.objectUrls.add(url);

    return url;
  }

  dispose(): void
  {
    this.disposed = true;

    for (const url of this.objectUrls) {
      URL.revokeObjectURL(url);
    }

    this.objectUrls.clear();
  }

  private settle(sha256: string, thumbnail: WorkspaceFileThumbnail): void
  {
    if (this.disposed) {
      return;
    }

    this.snapshot = new Map(this.snapshot).set(sha256, thumbnail);

    for (const listener of this.listeners) {
      listener();
    }
  }
}
