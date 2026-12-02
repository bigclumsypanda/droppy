import type { AgentTurnReplay } from "@/Application/Agents/Interfaces/AgentTurnReplay";
import type { ProviderErrorDiagnostic } from "@/Application/Security/Interfaces/ProviderErrorDiagnostic";

export interface DocumentChatAssistantMetadata
{
  readonly documentId: string;
  readonly chatId: string;
  readonly profileId: string | null;
  readonly modelId: string | null;
  readonly runId: string | null;
  readonly truncated: boolean;
  readonly committedOperationIds: readonly string[];
  readonly error: ProviderErrorDiagnostic | null;
  /** The turn as the model saw it, replayed on later turns; absent when it did not end normally. */
  readonly replay?: AgentTurnReplay;
}
