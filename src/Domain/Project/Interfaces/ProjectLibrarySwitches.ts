/**
 * Only the switches away from the library default, keyed by the entry's stable id. An id the library no longer
 * knows is ignored, so deleting a shared entry never breaks a project.
 */
export interface ProjectLibrarySwitches
{
  readonly skills: Readonly<Record<string, boolean>>;
  readonly mcpServers: Readonly<Record<string, boolean>>;
  /** `false` hides every skill from agents in this project; absent is on. */
  readonly skillsEnabled?: boolean;
}
