export interface AgentPersona
{
  readonly name: string;
  /** Empty when they gave none. */
  readonly instructions: string;
}
