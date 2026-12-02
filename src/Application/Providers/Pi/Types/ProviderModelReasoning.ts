import type { ThinkingBudgets } from "@earendil-works/pi-ai";

import type { PiThinkingLevel } from "@/Application/Agents/Pi/Types/PiThinkingLevel";

import type { ProviderReasoningBudgetField } from "./ProviderReasoningBudgetField";
import type { ProviderReasoningMode } from "./ProviderReasoningMode";
import type { ProviderReasoningSource } from "./ProviderReasoningSource";

/**
 * For custom/local providers, where Pi has no catalog. `levels` is the exact set of efforts the model supports; `budgets`
 * overrides the default mapping for budget mode.
 */
export interface ProviderModelReasoning
{
  readonly mode: ProviderReasoningMode;
  readonly budgetField: ProviderReasoningBudgetField | null;
  readonly levels: readonly PiThinkingLevel[];
  readonly budgets: ThinkingBudgets | null;
  readonly source: ProviderReasoningSource;
}
