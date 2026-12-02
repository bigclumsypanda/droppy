export interface PictureDownloadPort
{
  /**
   * Under `PictureLinkPolicy` (every redirect checked again); aborting `signal` stops it at once.
   *
   * @throws {Error} With a message for the model: a refused link, a failed answer, an abort.
   */
  downloadPicture(url: string, signal: AbortSignal): Promise<Uint8Array>;
}
