import type { AgentTurnReplay } from "@/Application/Agents/Interfaces/AgentTurnReplay";

import type { ChatAssistantStatus } from "../Types/ChatAssistantStatus";
import type { ChatTokenUsage } from "./ChatTokenUsage";
import type { PersistedAssistantBlock } from "./PersistedAssistantBlock";

export interface PersistedAssistantEnvelope
{
  readonly v: 1;
  readonly text: string;
  /** Optional: older envelopes lack it. */
  readonly reasoning?: string;
  /** Optional: older envelopes lack it. */
  readonly blocks?: readonly PersistedAssistantBlock[];
  readonly truncated?: boolean;
  readonly status: ChatAssistantStatus;
  readonly runId: string | null;
  readonly documentId: string;
  readonly chatId: string;
  readonly profileId: string | null;
  readonly modelId: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly committedOperationIds: readonly string[];
  readonly errorMessage: string | null;
  readonly errorCode: string | null;
  readonly retryable: boolean;
  readonly usage?: ChatTokenUsage | null;
  /** Absent for older rows, a turn too large or one the model never answered. */
  readonly replay?: AgentTurnReplay | null;
}
