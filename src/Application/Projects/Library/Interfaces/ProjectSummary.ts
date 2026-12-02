import type { DocumentAgentRuntimeKind } from "@/Application/Agents/Types/DocumentAgentRuntimeKind";

export interface ProjectSummary
{
  readonly id: string;
  readonly name: string;
  readonly fileCount: number;
  readonly updatedAt: string;
  /** Null for the home scope and for a project without one. */
  readonly folder: string | null;
  /** The chats with no project, working in the home directory. */
  readonly home: boolean;
  /** The sidebar lists the projects of the mode on screen. */
  readonly runtime: DocumentAgentRuntimeKind;
}
