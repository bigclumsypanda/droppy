import type { PendingWorkspaceFileUpload } from "@/Application/Projects/Files/Interfaces/PendingWorkspaceFileUpload";
import type { WorkspaceFileSink } from "@/Application/Projects/Files/Interfaces/WorkspaceFileSink";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

/**
 * One Undo step per sent message: assistant-ui hands every attachment to the adapter in the same tick, and each joins at
 * once, its bytes still being read, so reads finishing at different times never split the message.
 */
export class WorkspaceFileSendBatch
{
  private pending: { readonly sink: WorkspaceFileSink; readonly upload: PendingWorkspaceFileUpload; readonly settle: (file: WorkspaceFile | null) => void }[] = [];

  /** null when the project did not take it. */
  add(sink: WorkspaceFileSink, upload: PendingWorkspaceFileUpload): Promise<WorkspaceFile | null>
  {
    return new Promise((settle) => {
      if (this.pending.length === 0) {
        queueMicrotask(() => void this.flush());
      }

      this.pending.push({ sink, upload, settle });
    });
  }

  private async flush(): Promise<void>
  {
    const batch = this.pending;

    this.pending = [];

    const sink = batch[0]?.sink;

    if (sink === undefined) {
      return;
    }

    try {
      const added = await sink.add(batch.map((entry) => entry.upload));

      batch.forEach((entry, index) => entry.settle(added[index] ?? null));
    } catch {
      batch.forEach((entry) => entry.settle(null));
    }
  }
}
