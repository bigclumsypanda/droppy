import type { ProviderModelCacheState } from "@/Application/Ports/Interfaces/ProviderModelCacheState";

import type { ProviderModelCacheStateInput } from "./ProviderModelCacheStateInput";
import type { ProviderModelInput } from "./ProviderModelInput";
import type { ProviderModelRecord } from "./ProviderModelRecord";
import type { ProviderProfileInput } from "./ProviderProfileInput";
import type { ProviderProfileRecord } from "./ProviderProfileRecord";

export interface ProviderRepository
{
  upsertProfile(input: ProviderProfileInput): Promise<void>;
  getProfile(id: string): Promise<ProviderProfileRecord | null>;
  listProfiles(): Promise<readonly ProviderProfileRecord[]>;
  removeProfile(id: string): Promise<void>;
  /** In one transaction, clearing the others. */
  setDefaultProfile(id: string, at: string): Promise<void>;
  upsertModel(input: ProviderModelInput): Promise<void>;
  setDefaultModel(id: string): Promise<void>;
  listModels(profileId: string): Promise<readonly ProviderModelRecord[]>;
  removeModel(id: string): Promise<void>;
  /** Keeps automatic values and overrides. */
  invalidateCapabilityVerification?(profileId: string): Promise<void>;
  getModelCacheState?(profileId: string): Promise<ProviderModelCacheState>;
  setModelCacheState?(profileId: string, input: ProviderModelCacheStateInput): Promise<void>;
  syncDiscoveredModels?(profileId: string, models: readonly ProviderModelInput[], refreshedAt: string): Promise<void>;
}
