export interface WorkspaceSkill
{
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly scope: "project" | "global";
}
