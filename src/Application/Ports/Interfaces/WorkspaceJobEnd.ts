export interface WorkspaceJobEnd
{
  readonly exitCode: number | null;
  /** By a stop rather than by itself. */
  readonly stopped: boolean;
}
