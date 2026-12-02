import type { ChatScope } from "../Interfaces/ChatScope";

/** Rejects stale provider callbacks after the project or thread on screen changed: late events fail closed. */
export class ChatScopeKey
{
  static forScope(scope: ChatScope, chatId: string): string
  {
    return `project:${scope.projectId}/chat:${chatId}`;
  }

  static assertValid(scope: ChatScope): void
  {
    if (scope.projectId.trim().length === 0) {
      throw new Error("chat scope projectId must be non-empty");
    }
  }
}
