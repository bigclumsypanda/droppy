import type { StreamFn } from "@earendil-works/pi-agent-core";
import type { ThinkingBudgets } from "@earendil-works/pi-ai";

import type { PiModel } from "../Types/PiModel";
import type { PiThinkingLevel } from "../Types/PiThinkingLevel";

/** Implemented in `Infrastructure/Ai/Pi`. */
export interface PiModelRuntime
{
  readonly streamFn: StreamFn;
  /** Null when absent. */
  resolveModel(profileId: string, modelId: string): Promise<PiModel | null>;
  supportedThinkingLevels(model: PiModel): readonly PiThinkingLevel[];
  clampThinkingLevel(model: PiModel, level: PiThinkingLevel): PiThinkingLevel;
  /** `undefined` for models with native effort or no controllable reasoning. */
  thinkingBudgets(profileId: string, modelId: string): Promise<ThinkingBudgets | undefined>;
}
