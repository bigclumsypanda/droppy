import type { FileDropListener } from "@/Application/Ports/Types/FileDropListener";

import type { MockNativeBridge } from "../Models/MockNativeBridge";

export const fileDropMockMethods = {
  listenForFileDrops(this: MockNativeBridge, listener: FileDropListener): Promise<() => void>
  {
    this.fileDropListeners.add(listener);

    return Promise.resolve(() => this.fileDropListeners.delete(listener));
  },

  emitFileDrop(this: MockNativeBridge, paths: readonly string[]): void
  {
    for (const listener of [...this.fileDropListeners]) {
      listener({ type: "drop", paths });
    }
  },

  putFile(this: MockNativeBridge, path: string, content: string): void
  {
    this.files = { ...this.files, [path]: content };
  },

  removeFile(this: MockNativeBridge, path: string): void
  {
    const next = { ...this.files };
    delete next[path];
    this.files = next;
  },

  readFile(this: MockNativeBridge, path: string): string | undefined
  {
    return this.files[path];
  },

  readBinaryFile(this: MockNativeBridge, path: string): Uint8Array | undefined
  {
    const bytes = this.binaryFiles[path];

    return bytes === undefined ? undefined : new Uint8Array(bytes);
  },

  dumpFiles(this: MockNativeBridge): Readonly<Record<string, string>>
  {
    return { ...this.files };
  },
};
