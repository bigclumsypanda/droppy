export interface FileDropInput
{
  readonly path?: string;
  readonly name: string;
  readonly content?: string;
  /** Browser drops only; decoded by the view. */
  readonly blob?: Blob;
  readonly mimeType?: string;
  readonly error?: string;
}
