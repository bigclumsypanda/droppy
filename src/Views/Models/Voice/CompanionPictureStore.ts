import { COMPANION_THUMBNAILS } from "./Config/CompanionThumbnailConfig";

/**
 * A picture is keyed by what it shows and by `version` (it changes with the shader's source), so an older companion is
 * never shown. Without IndexedDB every picture is drawn.
 */
export class CompanionPictureStore
{
  private static readonly NAME = "droppy-companion-pictures";
  private static readonly STORE = "pictures";
  private readonly version: string;
  private database: Promise<IDBDatabase | null> | null = null;
  private written = 0;

  constructor(version: string)
  {
    this.version = version;
  }

  async recall(key: string): Promise<ImageBitmap | null>
  {
    const database = await this.open();

    if (database === null) {
      return null;
    }

    const found = await CompanionPictureStore.request<{ readonly blob: Blob } | undefined>(
      database.transaction(CompanionPictureStore.STORE).objectStore(CompanionPictureStore.STORE).get(this.name(key)),
    );

    if (found === undefined || found === null) {
      return null;
    }

    try {
      return await createImageBitmap(found.blob);
    } catch {
      return null;
    }
  }

  keep(key: string, picture: HTMLCanvasElement): void
  {
    picture.toBlob((blob) => {
      if (blob !== null) {
        void this.write(this.name(key), blob);
      }
    }, "image/png");
  }

  private name(key: string): string
  {
    return `${this.version}|${key}`;
  }

  private async write(name: string, blob: Blob): Promise<void>
  {
    const database = await this.open();

    if (database === null) {
      return;
    }

    const store = database.transaction(CompanionPictureStore.STORE, "readwrite").objectStore(CompanionPictureStore.STORE);

    await CompanionPictureStore.request(store.put({ name, blob, at: Date.now() }));
    this.written += 1;

    if (this.written % 40 === 0) {
      await this.trim(database);
    }
  }

  private async trim(database: IDBDatabase): Promise<void>
  {
    const store = database.transaction(CompanionPictureStore.STORE, "readwrite").objectStore(CompanionPictureStore.STORE);
    const count = await CompanionPictureStore.request<number>(store.count());
    let extra = (count ?? 0) - COMPANION_THUMBNAILS.stored;

    if (extra <= 0) {
      return;
    }

    await new Promise<void>((done) => {
      const cursor = store.index("at").openCursor();

      cursor.onsuccess = () => {
        const at = cursor.result;

        if (at === null || extra <= 0) {
          done();

          return;
        }

        at.delete();
        extra -= 1;
        at.continue();
      };

      cursor.onerror = () => done();
    });
  }

  private open(): Promise<IDBDatabase | null>
  {
    this.database ??= new Promise((done) => {
      if (typeof indexedDB === "undefined") {
        done(null);

        return;
      }

      const opening = indexedDB.open(CompanionPictureStore.NAME, 1);

      opening.onupgradeneeded = () => {
        opening.result.createObjectStore(CompanionPictureStore.STORE, { keyPath: "name" }).createIndex("at", "at");
      };

      opening.onsuccess = () => done(opening.result);
      opening.onerror = () => done(null);
      opening.onblocked = () => done(null);
    });

    return this.database;
  }

  private static request<Result>(request: IDBRequest): Promise<Result | null>
  {
    return new Promise((done) => {
      request.onsuccess = () => done(request.result as Result);
      request.onerror = () => done(null);
    });
  }
}
