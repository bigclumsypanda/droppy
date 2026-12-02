import type { ChatScope } from "@/Application/Chat/Interfaces/ChatScope";
import type { ChatTurnRunner } from "@/Views/Models/Chat/Interfaces/ChatTurnRunner";

export interface ScopedChatModelAdapterOptions
{
  readonly scope: ChatScope;
  readonly runner: ChatTurnRunner;
  /** A brand-new thread has no remote id when its first turn starts, so the adapter awaits its initialization. */
  readonly resolveThreadId: () => Promise<string>;
}
