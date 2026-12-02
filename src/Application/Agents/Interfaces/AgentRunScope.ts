/** Bound to one project and chat: every tool refuses to act once another project is active. */
export interface AgentRunScope
{
  readonly projectId: string;
  readonly chatId: string;
  /** For stale-run detection. */
  readonly projectRevision: number;
}
