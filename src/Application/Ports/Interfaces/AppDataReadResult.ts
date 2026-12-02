/** Only relative paths are accepted: absolute paths and parent traversal are rejected natively. */

export interface AppDataReadResult
{
  readonly path: string;
  readonly content: string;
  readonly sizeBytes: number;
}
