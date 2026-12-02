/** A logical path, never a host path. */
export interface ProjectSkillResourceSnapshot
{
  readonly relativePath: string;
  readonly content: string;
  readonly contentType: string;
  readonly createdAt: string;
}
