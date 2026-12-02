import type { ProviderModelRecord } from "@/Application/Persistence/Interfaces/ProviderModelRecord";
import type { ModelsDevModelMetadata } from "@/Application/Providers/Pi/Types/ModelsDevModelMetadata";
import type { ProviderModelReasoning } from "@/Application/Providers/Pi/Types/ProviderModelReasoning";

export interface PiDiscoveredModelInput
{
  readonly profileId: string;
  readonly modelId: string;
  readonly isDefault: boolean;
  readonly at: string;
  readonly existing: ProviderModelRecord | undefined;
  /** `null` when the endpoint lists only ids. */
  readonly displayName: string | null;
  /** `null` when the server omitted them. */
  readonly contextWindow: number | null;
  readonly maxOutputTokens: number | null;
  /** Seeded only when the user has not chosen one. */
  readonly detected: ProviderModelReasoning | null;
  /** For a model Pi's catalog does not own; `null` when unavailable. */
  readonly enrichment: ModelsDevModelMetadata | null;
}
