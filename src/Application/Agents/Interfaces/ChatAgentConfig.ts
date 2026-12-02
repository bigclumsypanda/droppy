export interface ChatAgentConfig
{
  readonly mode: "chat";
  readonly agentId: string;
  readonly instructions: string;
  /** Null for no limit. */
  readonly stepLimit: number | null;
}
