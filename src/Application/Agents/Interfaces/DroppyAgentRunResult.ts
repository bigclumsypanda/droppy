import type { DroppyGenerationOutcome } from "../Types/DroppyGenerationOutcome";
import type { DroppyAgentStepRecord } from "./DroppyAgentStepRecord";

export interface DroppyAgentRunResult
{
  readonly outcome: DroppyGenerationOutcome;
  readonly finalText: string;
  readonly steps: readonly DroppyAgentStepRecord[];
  readonly committedOperationIds: readonly string[];
  readonly eventsDelivered: number;
  readonly message?: string;
  /** The provider stopped on its output-token limit. */
  readonly truncated?: boolean;
}
