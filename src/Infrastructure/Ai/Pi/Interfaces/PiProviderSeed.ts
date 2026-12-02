import type { ProviderModelReasoning } from "@/Application/Providers/Pi/Types/ProviderModelReasoning";

/** `null` means unknown: the builder falls back to its defaults. */
export interface PiProviderSeed
{
  readonly modelId: string;
  readonly name: string | null;
  readonly contextWindow: number | null;
  readonly maxOutputTokens: number | null;
  readonly reasoning: ProviderModelReasoning;
  readonly imageInput: boolean | null;
}
