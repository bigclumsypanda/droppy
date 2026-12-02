import type { McpToolIssueCode } from "../Types/McpToolIssueCode";

export interface McpServerToolState
{
  readonly name: string;
  readonly description: string;
  /** The server's allow and deny lists. */
  readonly enabled: boolean;
  /** The agent gets it right now. */
  readonly registered: boolean;
  /** Why the tool cannot be used, switched on or not; such a tool is shown off. */
  readonly issue: McpToolIssueCode | null;
}
