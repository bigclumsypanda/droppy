import type { ThinkingBudgets } from "@earendil-works/pi-ai";

import type { PiThinkingLevel } from "@/Application/Agents/Pi/Types/PiThinkingLevel";

import type { ProviderReasoningBudgetField } from "../Types/ProviderReasoningBudgetField";

/**
 * Droppy's chosen, deliberately conservative mapping of efforts onto token budgets, not a claim about any model. Pi still
 * clamps a budget so the answer keeps room under the model's output ceiling.
 */
export const PI_REASONING_DEFAULT_BUDGETS: ThinkingBudgets = {
  minimal: 1024,
  low: 2048,
  medium: 8192,
  high: 16384,
};

/** For a reasoning-capable custom model. */
export const PI_REASONING_DEFAULT_LEVELS: readonly PiThinkingLevel[] = ["off", "minimal", "low", "medium", "high"];

/** Ascending; the UI offers only a subset. */
export const PI_MODEL_THINKING_LEVELS: readonly PiThinkingLevel[] = ["off", "minimal", "low", "medium", "high", "xhigh", "max"];

/** Most specific first. */
export const PI_REASONING_BUDGET_FIELDS: readonly ProviderReasoningBudgetField[] = [
  "thinking_budget_tokens",
  "thinking_budget",
  "thinking_token_budget",
];

export const PI_REASONING_DEFAULT_BUDGET_FIELD: ProviderReasoningBudgetField = "thinking_budget_tokens";
