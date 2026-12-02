export interface FilesPagePreference
{
  /** A picture or document sent in a project chat is kept in the project's files. */
  readonly chatAttachmentsInFiles: boolean;
  /** CSS pixels (`FILES_TILE_SIZE` bounds it). */
  readonly tileSize: number;
}
