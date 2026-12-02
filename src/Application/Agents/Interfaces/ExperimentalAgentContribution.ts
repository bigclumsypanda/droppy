import type { ExperimentalToolSetContext } from "../Types/ExperimentalToolSetContext";
import type { DroppyBoundTool } from "./DroppyBoundTool";

export interface ExperimentalAgentContribution
{
  /** Known to the allowlist even while the experiment is off. */
  readonly toolNames: readonly string[];
  readonly instructions: string | null;
  readonly createTools: (context: ExperimentalToolSetContext) => readonly DroppyBoundTool[];
}
