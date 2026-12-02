/** `total` is null when the server sends no length. */
export interface AppUpdateDownloadProgress
{
  readonly downloaded: number;
  readonly total: number | null;
}
