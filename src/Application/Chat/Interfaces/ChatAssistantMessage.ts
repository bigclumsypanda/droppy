import type { AgentTurnReplay } from "@/Application/Agents/Interfaces/AgentTurnReplay";
import type { ProviderErrorDiagnostic } from "@/Application/Security/Interfaces/ProviderErrorDiagnostic";
import type { ChatAssistantBlock } from "../Types/ChatAssistantBlock";
import type { ChatAssistantStatus } from "../Types/ChatAssistantStatus";
import type { ChatTokenUsage } from "./ChatTokenUsage";
import type { ChatToolActivity } from "./ChatToolActivity";

export interface ChatAssistantMessage
{
  readonly id: string;
  readonly role: "assistant";
  readonly text: string;
  /** Shown collapsed, never mixed into the answer text. */
  readonly reasoning: string;
  /**
   * In the order the model produced them. `text`/`reasoning`/`tools` are flat projections for retry, context and
   * persistence.
   */
  readonly blocks: readonly ChatAssistantBlock[];
  readonly status: ChatAssistantStatus;
  /** The model hit its output limit. */
  readonly truncated: boolean;
  /** Document + chat + agent turn. */
  readonly runId: string | null;
  readonly documentId: string;
  readonly chatId: string;
  readonly profileId: string | null;
  readonly modelId: string | null;
  readonly tools: readonly ChatToolActivity[];
  readonly error: ProviderErrorDiagnostic | null;
  /** Retry must not replay these. */
  readonly committedOperationIds: readonly string[];
  readonly usage?: ChatTokenUsage | null;
  /** Replayed on later turns; null when it was too large or the model never answered. */
  readonly replay?: AgentTurnReplay | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}
