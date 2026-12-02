import type { DroppyAgentMode } from "../Types/DroppyAgentMode";

export interface DroppyAgentEventBase
{
  readonly agentId: string;
  readonly mode: DroppyAgentMode;
  readonly contextKey: string;
  readonly turnId: string;
}
