import type { ScopedChatStore } from "@/Application/Chat/Persistence/ScopedChatStore";

export interface ScopedChatSessions
{
  readonly store: ScopedChatStore;
  /** Bumped by every session write, so session lists never read stale rows. */
  readonly revision: number;
  readonly restoredToken: number;
  readonly markRestored: () => void;
}
