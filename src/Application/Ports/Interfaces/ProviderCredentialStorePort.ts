/**
 * Secrets live in the native secure store (Stronghold), scoped to provider-profile credentials: callers cannot pick a
 * vault namespace or record type. Plaintext exists only for one get/set/delete call — never in Zustand, localStorage,
 * React Query caches, SQLite, diagnostics or serialized errors.
 */

import type { ProviderCredentialRecord } from "@/Application/Ports/Types/ProviderCredentialRecord";
import type { ProviderCredentialRecordWrite } from "@/Application/Ports/Types/ProviderCredentialRecordWrite";
import type { ProviderCredentialWriteOutcome } from "@/Application/Ports/Types/ProviderCredentialWriteOutcome";

export interface ProviderCredentialStorePort
{
  /** Null when absent. */
  getProviderCredential(profileId: string): Promise<string | null>;
  /**
   * Without returning the secret: settings UI uses this so the plaintext never enters webview memory on routine renders;
   * `getProviderCredential` is for request time.
   */
  hasProviderCredential(profileId: string): Promise<boolean>;
  setProviderCredential(profileId: string, value: string): Promise<void>;
  /** A no-op when absent. */
  deleteProviderCredential(profileId: string): Promise<void>;
  /** Value and revision in one round trip: the read half of the Pi `CredentialStore`'s serialized read-modify-write. */
  readProviderCredentialRecord(profileId: string): Promise<ProviderCredentialRecord>;
  /**
   * Atomic native compare-and-set: two concurrent writers cannot both observe the same revision.
   * `expectedRevision: null` skips the check.
   */
  writeProviderCredentialRecord(input: ProviderCredentialRecordWrite): Promise<ProviderCredentialWriteOutcome>;
}
