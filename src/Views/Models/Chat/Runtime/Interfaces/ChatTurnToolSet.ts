import type { DroppyBoundTool } from "@/Application/Agents/Interfaces/DroppyBoundTool";
import type { ProjectFileToolDependencies } from "@/Application/Agents/Interfaces/ProjectFileToolDependencies";

export interface ChatTurnToolSet
{
  readonly definitions: readonly DroppyBoundTool[];
  /** Among `definitions` (whether the instructions mention attachments). */
  readonly attachmentTools: readonly DroppyBoundTool[];
  readonly projectFiles: ProjectFileToolDependencies | null;
  readonly switchedOff: ReadonlySet<string>;
  readonly declared: ReadonlySet<string>;
}
