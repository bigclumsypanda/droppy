/** Keeping is not a change of a project: its file list naming `sha256` makes the file part of it. */
export interface StagedProjectFile
{
  readonly sha256: string;
  readonly size: number;
  readonly mediaType: string;
  /** Never a path. */
  readonly suggestedName: string;
}
