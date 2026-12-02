export interface AcpAgentServer
{
  readonly name: string;
  /** "connected", "pending", "failed", "needs-auth", "disabled". */
  readonly status: string;
  readonly tools: number;
}
