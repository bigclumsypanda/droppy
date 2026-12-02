/** stdout and stderr together, the middle left out when long. */
export interface WorkspaceRunResult
{
  readonly exitCode: number | null;
  readonly output: string;
  readonly timedOut: boolean;
  readonly cancelled: boolean;
  readonly omittedBytes: number;
  /** The background job it goes on as (`detachCommand`); null when it ended here. */
  readonly detached: string | null;
}
