/**
 * `value === null` deletes. `expectedRevision === null` skips the check; otherwise the write applies only when the
 * revision matches.
 */
export interface ProviderCredentialRecordWrite
{
  readonly profileId: string;
  readonly value: string | null;
  readonly expectedRevision: number | null;
}
