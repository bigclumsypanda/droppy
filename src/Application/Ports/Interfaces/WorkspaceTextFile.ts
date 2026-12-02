/** `binary` when not UTF-8 text (then `content` is empty). */
export interface WorkspaceTextFile
{
  readonly content: string;
  readonly size: number;
  readonly binary: boolean;
}
