import type { ToolLane } from "../Models/ToolLane";
import type { DroppyAgentEvent } from "../Types/DroppyAgentEvent";
import type { DroppyRecordedToolCall } from "./DroppyRecordedToolCall";

export interface DocumentToolExecutionHooks
{
  readonly contextKey: string;
  readonly signal?: AbortSignal;
  readonly isCurrent: () => boolean;
  /** Read at every call: a switched-off tool is refused before its handler runs. */
  readonly isDisabled?: (name: string) => boolean;
  readonly getStepNumber: () => number;
  readonly lane?: ToolLane;
  readonly now?: () => number;
  /** `markExternalRead`, so the user's next typing opens a new history entry instead of merging into one the agent read. */
  readonly beforeTool?: () => void;
  /**
   * When present, the executor fills a mutation's missing `baseRevision` (and derives `operationId`), so the model never
   * tracks concurrency metadata.
   */
  readonly currentRevision?: (input: Readonly<Record<string, unknown>>) => number;
  readonly emit: (event: DroppyAgentEvent) => void;
  readonly createBase: () => Pick<DroppyAgentEvent, "agentId" | "mode" | "contextKey" | "turnId"> & {
    readonly agentId: string;
    readonly mode: DroppyAgentEvent["mode"];
    readonly contextKey: string;
    readonly turnId: string;
  };
  readonly onMutationCommitted?: (operationId: string) => void;
  /** Transport runtimes have no SDK step records: they build steps from this hook plus streamed text. */
  readonly onToolRecorded?: (record: DroppyRecordedToolCall & { readonly stepNumber: number }) => void;
  readonly onRevisionChanged?: (change: {
    readonly toolName: string;
    readonly operationId: string;
    readonly previousRevision: number;
    readonly revision: number;
    readonly summary?: string;
    readonly affectedIds?: readonly string[];
  }) => void;
}
