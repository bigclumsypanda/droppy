import type { CopyProjectChatsInput } from "../Interfaces/CopyProjectChatsInput";

/**
 * Save As switches the project before the copy lands; without this gate the chat panel would list the new scope, see
 * nothing and create a placeholder chat beside the copied threads.
 */
export class ScopedChatBranchCopyCoordinator
{
  private readonly pending = new Map<string, Promise<number>>();

  /**
   * Registers the promise synchronously. `onSettled` runs before the tracked promise settles, so a waiter sees the
   * invalidated caches.
   */
  run(input: CopyProjectChatsInput, copy: () => Promise<number>, onSettled: () => void): Promise<number>
  {
    const run = copy().then((copied) => {
      onSettled();

      return copied;
    });

    this.pending.set(input.toProjectId, run);

    void run.finally(() => {
      if (this.pending.get(input.toProjectId) === run) {
        this.pending.delete(input.toProjectId);
      }
    }).catch(() => undefined);

    return run;
  }

  /** Swallows its failure. */
  async settle(projectId: string): Promise<void>
  {
    const pending = this.pending.get(projectId);

    if (pending !== undefined) {
      await pending.catch(() => undefined);
    }
  }
}
