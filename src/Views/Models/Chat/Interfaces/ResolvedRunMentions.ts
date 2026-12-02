export interface ResolvedRunMentions
{
  /** By id, so renames do not break older messages. */
  readonly mentionedFiles: readonly {
    readonly id: string;
    readonly name: string;
    readonly kind: string;
  }[];
  /** Rejected before any model or tool runs (forged or stale). */
  readonly rejectedIds: readonly string[];
}
