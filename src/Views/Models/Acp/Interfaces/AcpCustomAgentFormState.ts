export interface AcpCustomAgentFormState
{
  /** null for a new one. */
  readonly id: string | null;
  readonly name: string;
  readonly command: string;
  /** One argument per line. */
  readonly args: string;
  /** One `NAME=value` per line. */
  readonly env: string;
}
