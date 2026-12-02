import type { ThinkingBudgets } from "@earendil-works/pi-ai";

import type { ObserverNews } from "../../Interfaces/ObserverNews";
import type { TurnInbox } from "../../Interfaces/TurnInbox";
import type { PiAgentTool } from "../Types/PiAgentTool";
import type { PiHistoryMessage } from "../Types/PiHistoryMessage";
import type { PiImageAttachment } from "../Types/PiImageAttachment";
import type { PiModel } from "../Types/PiModel";
import type { PiThinkingLevel } from "../Types/PiThinkingLevel";
import type { PiConversationSystem } from "./PiConversationSystem";

/**
 * The caller owns the thread history; the engine seeds a fresh Pi `Agent` from it and never persists a second
 * conversation.
 */
export interface PiAgentRunRequest
{
  /** For a conversation without a kept opening message (`system`). */
  readonly systemPrompt: string;
  /** Replaces `systemPrompt` when set. */
  readonly system?: PiConversationSystem;
  /** Kept with the turn. */
  readonly droppedTurns?: number;
  /** Text only, oldest first. */
  readonly history: readonly PiHistoryMessage[];
  readonly prompt: string;
  readonly images: readonly PiImageAttachment[];
  readonly model: PiModel;
  readonly thinkingLevel: PiThinkingLevel;
  /** For budget-mode models. */
  readonly thinkingBudgets?: ThinkingBudgets;
  readonly tools: readonly PiAgentTool[];
  /** Forwarded to providers for prompt caching. */
  readonly sessionId?: string;
  /** Whatever its size (`/compact`). */
  readonly compactNow?: boolean;
  readonly maxSteps?: number;
  readonly abortSignal?: AbortSignal;
  /** Asked when a step only spoke (it would end the run): a reminder keeps the run going; null lets it end. */
  readonly goesOn?: () => string | null;
  /** Asked when a step wrote only text (unheard, it would end the run): a reminder keeps it going; null lets it end. */
  readonly unheard?: () => string | null;
  /** Wall clock, ms: Droppy's last word heard or caption shown; now while it still talks. */
  readonly quietSince?: () => number;
  /** The user's setting, read at every request. */
  readonly picturesKept?: () => number;
  /** Taken right after each step's calls. */
  readonly inbox?: TurnInbox;
  /** `pictured`: the call brought a picture itself. */
  readonly observe?: (toolName: string, pictured: boolean) => Promise<ObserverNews | null>;
}
