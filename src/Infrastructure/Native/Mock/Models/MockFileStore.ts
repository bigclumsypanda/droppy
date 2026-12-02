import type { StagedProjectFile } from "@/Application/Ports/Interfaces/StagedProjectFile";
import { WORKSPACE_FILE_LIMITS } from "@/Domain/Project/Config/WorkspaceFileConfig";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";

export class MockFileStore
{
  private readonly bytes = new Map<string, Uint8Array>();

  async stage(name: string, bytes: Uint8Array): Promise<StagedProjectFile>
  {
    const type = WorkspaceFiles.typeOfName(name);

    if (type === undefined || bytes.length === 0 || bytes.length > WORKSPACE_FILE_LIMITS.maxFileBytes) {
      throw new Error(`${name}: this file cannot be added`);
    }

    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
    const sha256 = [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    this.bytes.set(sha256, bytes.slice());

    return { sha256, size: bytes.length, mediaType: type.mediaType, suggestedName: name };
  }

  read(sha256: string): Uint8Array
  {
    const kept = this.bytes.get(sha256);

    if (kept === undefined) {
      throw new Error(`cannot read file ${sha256}`);
    }

    return kept.slice();
  }

  sweep(keep: readonly string[]): number
  {
    const wanted = new Set(keep);
    let removed = 0;

    for (const sha256 of [...this.bytes.keys()]) {
      if (!wanted.has(sha256)) {
        this.bytes.delete(sha256);
        removed += 1;
      }
    }

    return removed;
  }
}
