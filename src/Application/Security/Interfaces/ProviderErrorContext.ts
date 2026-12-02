import type { ProviderErrorCode } from "../Types/ProviderErrorCode";
import type { ProviderErrorStage } from "../Types/ProviderErrorStage";

export interface ProviderErrorContext
{
  readonly requestHeaders?: Readonly<Record<string, string>>;
  /** Request-time credentials to remove from arbitrary provider text. */
  readonly secrets?: readonly string[];
  readonly providerKind?: string;
  readonly operation?: string;
  readonly requestId?: string;
  readonly profileId?: string;
  readonly modelId?: string;
  readonly stage?: ProviderErrorStage;
  readonly retryCount?: number;
  readonly durationMs?: number;
  readonly responseStarted?: boolean;
  /** Including compatible servers. */
  readonly localEndpoint?: boolean;
  /** Makes Retry-After deterministic (tests, native adapters). */
  readonly nowMs?: number;
  readonly code?: ProviderErrorCode;
  /** For `unsupported_capability` failures. */
  readonly capability?: "tool-calling" | "image-input";
}
