import type { ProjectInstructionsSnapshot } from "./ProjectInstructionsSnapshot";
import type { ProjectLibrarySwitches } from "./ProjectLibrarySwitches";

/** The `agent_configuration` column. Secrets, transcripts and caches never enter it. */
export interface ProjectAgentConfiguration
{
  /** Empty when not described. */
  readonly description: string;
  readonly instructions: ProjectInstructionsSnapshot;
  readonly librarySwitches: ProjectLibrarySwitches;
  /** Every other tool is on. */
  readonly disabledTools: readonly string[];
  /** By server id; only new chats: begun chats keep theirs. */
  readonly mutedMcpServers: readonly string[];
}
