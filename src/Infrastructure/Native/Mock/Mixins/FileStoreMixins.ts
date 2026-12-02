import type { FileStorePort } from "@/Application/Ports/Interfaces/FileStorePort";

import type { MockNativeBridge } from "../Models/MockNativeBridge";

export const fileStoreMockMethods: ThisType<MockNativeBridge> & FileStorePort = {
  stagePickedFiles(this: MockNativeBridge)
  {
    this.calls.push("stagePickedFiles");

    return Promise.resolve(null);
  },

  stageDroppedFiles(this: MockNativeBridge, paths)
  {
    this.calls.push("stageDroppedFiles");

    return Promise.resolve({ files: [], rejected: paths.map((path) => `${path}: dropped paths are read only by the desktop app`) });
  },

  stageFileBytes(this: MockNativeBridge, name, bytes)
  {
    this.calls.push("stageFileBytes");

    return this.fileStore.stage(name, bytes);
  },

  readStoredFile(this: MockNativeBridge, sha256)
  {
    return Promise.resolve().then(() => this.fileStore.read(sha256));
  },

  exportStoredFile(this: MockNativeBridge)
  {
    this.calls.push("exportStoredFile");

    return Promise.resolve(false);
  },

  sweepStoredFiles(this: MockNativeBridge, keep)
  {
    return Promise.resolve(this.fileStore.sweep(keep));
  },
};
