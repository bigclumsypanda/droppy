/** The bytes live once in the native file store, named by their SHA-256. */
export interface WorkspaceFile
{
  /** From the content's digest: what mentions point at, so a rename never breaks them. */
  readonly id: string;
  /** Unique in the project, carrying its type's extension. */
  readonly name: string;
  readonly mediaType: string;
  readonly sizeBytes: number;
  readonly sha256: string;
  readonly addedAt: string;
}
