import type { PiThinkingLevel } from "@/Application/Agents/Pi/Types/PiThinkingLevel";

import type { ProviderModelReasoning } from "./ProviderModelReasoning";

/** Unknown capability metadata does not gate the UI behind a manual verification step. */
export interface PiProviderModelSummary
{
  readonly id: string;
  readonly name: string;
  readonly providerId: string;
  readonly reasoning: boolean;
  readonly reasoningConfig: ProviderModelReasoning;
  readonly imageInput: boolean;
  readonly contextWindow: number;
  readonly maxTokens: number;
  readonly thinkingLevels: readonly PiThinkingLevel[];
  readonly isDefault: boolean;
  /** Chat pickers skip a model the user switched off. */
  readonly enabled: boolean;
  /** Kept even when the endpoint does not list it; the user may remove it. */
  readonly manual: boolean;
}
