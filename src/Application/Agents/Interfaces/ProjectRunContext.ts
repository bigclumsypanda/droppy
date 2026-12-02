import type { OpenProjectState } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectState";

/**
 * The runner captures an immutable `AgentRunScope` from this snapshot at turn start; switching projects replaces the
 * snapshot, which ends a stale run through the run-generation guard.
 */
export interface ProjectRunContext
{
  readonly projectId: string;
  readonly projectName: string;
  readonly projectRevision: number;
  readonly coordinator: () => OpenProjectState | null;
}
