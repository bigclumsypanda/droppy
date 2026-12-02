import type { ProviderModelReasoning } from "./ProviderModelReasoning";

/** `null` limits clear the override and let Pi fall back to the synthesized default. */
export interface PiModelSettings
{
  readonly contextWindow: number | null;
  readonly maxOutputTokens: number | null;
  readonly reasoning: ProviderModelReasoning;
}
