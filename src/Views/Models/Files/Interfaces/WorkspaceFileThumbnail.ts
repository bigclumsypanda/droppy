export interface WorkspaceFileThumbnail
{
  readonly url: string | null;
  /** No larger than a tile needs, so the grid draws at once. */
  readonly tile: string | null;
  readonly missing: boolean;
}
