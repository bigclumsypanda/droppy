/** `AGENTS.md` semantics: always loaded. */
export interface ProjectInstructionsSnapshot
{
  readonly markdown: string;
  readonly enabled: boolean;
  readonly updatedAt: string | null;
}
