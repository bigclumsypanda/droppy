import type { DroppyAgentEventBase } from "@/Application/Agents/Interfaces/DroppyAgentEventBase";
import type { DroppyAgentEvent } from "@/Application/Agents/Types/DroppyAgentEvent";

export interface AgentTurnEventsDependencies
{
  readonly base: DroppyAgentEventBase;
  readonly stepLimit: number | null;
  readonly profileId: string;
  readonly modelId: string;
  readonly emit: (event: DroppyAgentEvent) => void;
}
