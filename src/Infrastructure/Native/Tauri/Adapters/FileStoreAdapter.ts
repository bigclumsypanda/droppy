import { invoke } from "@tauri-apps/api/core";

import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import type { FileStorePort } from "@/Application/Ports/Interfaces/FileStorePort";
import type { StagedProjectFile } from "@/Application/Ports/Interfaces/StagedProjectFile";
import type { StagedProjectFiles } from "@/Application/Ports/Interfaces/StagedProjectFiles";

import { BinaryPayload } from "../Models/BinaryPayload";

export class FileStoreAdapter
{
  static create(): FileStorePort
  {
    return {
      stagePickedFiles: () => FileStoreAdapter.call<StagedProjectFiles | null>("file_store.stage_pick", {}),

      stageDroppedFiles: (paths) => FileStoreAdapter.call<StagedProjectFiles>("file_store.stage_dropped", { request: { paths } }),

      async stageFileBytes(name, bytes)
      {
        // The bytes are the raw request body; the name rides as base64 UTF-8 in a header.
        const headers = { "x-file-name": BinaryPayload.toBase64(new TextEncoder().encode(name)) };

        try {
          return await invoke<StagedProjectFile>("file_store.stage_bytes", bytes, { headers });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async readStoredFile(sha256)
      {
        // A raw IPC response arrives as an ArrayBuffer.
        return new Uint8Array(await FileStoreAdapter.call<ArrayBuffer>("file_store.read", { request: { sha256 } }));
      },

      async exportStoredFile(sha256, name)
      {
        return (await FileStoreAdapter.call<unknown>("file_store.export", { request: { sha256, name } })) !== null;
      },

      sweepStoredFiles: (keep) => FileStoreAdapter.call<number>("file_store.sweep", { request: { keep } }),
    };
  }

  private static async call<T>(command: string, args: Record<string, unknown>): Promise<T>
  {
    try {
      return await invoke<T>(command, args);
    } catch (error) {
      throw NativeErrorMapper.fromPayload(error);
    }
  }
}
