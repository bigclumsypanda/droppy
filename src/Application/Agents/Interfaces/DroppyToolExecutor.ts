import type { DroppyToolOutcome } from "../Types/DroppyToolOutcome";
import type { DroppyBoundTool } from "./DroppyBoundTool";
import type { DroppyRecordedToolCall } from "./DroppyRecordedToolCall";

export interface DroppyToolExecutor
{
  readonly definitions: readonly DroppyBoundTool[];
  execute(name: string, input: unknown, toolCallId: string, signal?: AbortSignal): Promise<DroppyToolOutcome>;
  records(): readonly DroppyRecordedToolCall[];
}
