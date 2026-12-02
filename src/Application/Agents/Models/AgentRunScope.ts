import type { AgentRunScope } from "../Interfaces/AgentRunScope";
import type { AgentRunScopeInput } from "../Interfaces/AgentRunScopeInput";

/** Fails closed on an empty id. */
export class AgentRunScopeModel
{
  static capture(input: AgentRunScopeInput): AgentRunScope
  {
    if (input.projectId.trim().length === 0) {
      throw new Error("run scope projectId must be non-empty");
    }

    if (input.chatId.trim().length === 0) {
      throw new Error("run scope chatId must be non-empty");
    }

    return {
      projectId: input.projectId,
      chatId: input.chatId,
      projectRevision: input.projectRevision,
    };
  }
}
