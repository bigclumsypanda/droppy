/**
 * `value` is the serialized payload (a JSON `api_key`/`oauth` record), null when not configured. The revision backs
 * the compare-and-set of the Pi `CredentialStore.modify` contract.
 */
export interface ProviderCredentialRecord
{
  readonly value: string | null;
  readonly revision: number;
}
