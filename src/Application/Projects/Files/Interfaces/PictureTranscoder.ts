export interface PictureTranscoder
{
  /** @throws {Error} When the bytes are no picture this computer can decode. */
  toPng(bytes: Uint8Array): Promise<Uint8Array>;
}
