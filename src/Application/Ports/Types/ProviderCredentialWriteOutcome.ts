/**
 * `applied === false`: the revision did not match and nothing was written; re-read and retry. `revision` is the
 * post-write (or observed) one.
 */
export interface ProviderCredentialWriteOutcome
{
  readonly applied: boolean;
  readonly revision: number;
}
