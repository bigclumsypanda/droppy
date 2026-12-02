/** Stopping the call aborts the download; a call that is no longer current saves nothing. */
export interface PictureDownloadCall
{
  readonly signal?: AbortSignal;
  readonly isCurrent: () => boolean;
}
