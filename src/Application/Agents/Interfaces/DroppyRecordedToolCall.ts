import type { DroppyToolResultCategory } from "../Types/DroppyToolResultCategory";

export interface DroppyRecordedToolCall
{
  readonly toolName: string;
  readonly toolCallId: string;
  readonly category: DroppyToolResultCategory;
  readonly operationId?: string;
  readonly durationMs: number;
}
