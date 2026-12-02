import type { DroppyAgentRunResult } from "./DroppyAgentRunResult";

export interface DocumentAgentTurnOutcome
{
  readonly runId: string;
  readonly result: DroppyAgentRunResult;
}
