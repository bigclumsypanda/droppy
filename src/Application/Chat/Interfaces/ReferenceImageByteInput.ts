export interface ReferenceImageByteInput
{
  readonly name: string;
  /** Validated against the signature, never trusted alone. */
  readonly mimeType: string;
  readonly bytes: Uint8Array;
}
