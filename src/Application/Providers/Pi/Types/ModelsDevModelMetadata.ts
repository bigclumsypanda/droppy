import type { PiThinkingLevel } from "@/Application/Agents/Pi/Types/PiThinkingLevel";

/** Everything else upstream (pricing, knowledge dates, …) is discarded at parse time. */
export interface ModelsDevModelMetadata
{
  readonly name: string | null;
  readonly reasoning: boolean;
  /** Null when `reasoning_options` lists none (`ModelsDevReasoningOptions`). */
  readonly reasoningLevels: readonly PiThinkingLevel[] | null;
  readonly contextWindow: number | null;
  readonly maxOutputTokens: number | null;
  readonly imageInput: boolean;
}
