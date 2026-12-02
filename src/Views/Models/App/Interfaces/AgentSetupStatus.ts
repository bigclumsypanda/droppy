export interface AgentSetupStatus
{
  readonly readyProviders: number;
  /** null until looked for (ACP mode or its page opened). */
  readonly readyAcpAgents: number | null;
  readonly models: number;
  /** null while none is chosen. */
  readonly defaultModel: string | null;
  readonly skills: number;
  readonly servers: number;
  readonly serversOnByDefault: number;
}
