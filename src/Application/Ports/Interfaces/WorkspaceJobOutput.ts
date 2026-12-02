export interface WorkspaceJobOutput
{
  readonly text: string;
  readonly next: number;
  /** Bytes between the asked offset and the oldest one still kept (a long output keeps its latest part). */
  readonly skipped: number;
  readonly running: boolean;
  readonly exitCode: number | null;
}
