import type { PiModelSettings } from "../Types/PiModelSettings";
import type { PiProviderChangeListener } from "../Types/PiProviderChangeListener";
import type { PiProviderDraft } from "../Types/PiProviderDraft";
import type { PiProviderRefreshResult } from "../Types/PiProviderRefreshResult";
import type { PiProviderSummary } from "../Types/PiProviderSummary";

/**
 * The single provider/model source for Provider Settings and Chat. Identity and base URL live in the profile table;
 * model metadata comes from Pi's `Models` (a model is synthesized for custom OpenAI-compatible endpoints). Never exposes
 * a secret.
 */
export interface PiProviderRegistry
{
  listProviders(): Promise<readonly PiProviderSummary[]>;
  getProvider(providerId: string): Promise<PiProviderSummary | null>;
  /** Secrets are handled by `PiAuthPort`, not here. */
  saveProvider(draft: PiProviderDraft): Promise<PiProviderSummary>;
  /** The caller clears its credential first. */
  removeProvider(providerId: string): Promise<void>;
  addManualModel(providerId: string, modelId: string): Promise<PiProviderSummary>;
  /** One the endpoint's latest discovery lists stays as a discovered model; any other is removed. */
  removeManualModel(providerId: string, modelId: string): Promise<void>;
  updateModelSettings(providerId: string, modelId: string, settings: PiModelSettings): Promise<PiProviderSummary>;
  /** They stay listed in settings. */
  setModelsEnabled(providerId: string, modelIds: readonly string[], enabled: boolean): Promise<void>;
  /** It becomes its provider's default model and its provider the default provider; existing chats keep their model. */
  setDefaultModel(providerId: string, modelId: string): Promise<PiProviderSummary>;
  /** All configured providers when omitted. */
  refresh(providerId?: string): Promise<PiProviderRefreshResult>;
  /** Custom and local endpoints. */
  refreshStale(): Promise<PiProviderRefreshResult>;
  subscribe(listener: PiProviderChangeListener): () => void;
}
