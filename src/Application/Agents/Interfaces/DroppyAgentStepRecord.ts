import type { DroppyRecordedToolCall } from "./DroppyRecordedToolCall";

/** Kept so retries resume instead of duplicating. */
export interface DroppyAgentStepRecord
{
  readonly stepNumber: number;
  readonly text: string;
  readonly reasoningText?: string;
  readonly toolCalls: readonly DroppyRecordedToolCall[];
  readonly inputTokens?: number;
  readonly outputTokens?: number;
}
