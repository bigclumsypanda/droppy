import type { ProviderKind } from "@/Application/Ports/Types/ProviderKind";
import type { PiAuthMethod } from "./PiAuthMethod";
import type { PiProviderAuthStatus } from "./PiProviderAuthStatus";
import type { PiProviderModelSummary } from "./PiProviderModelSummary";

export interface PiProviderSummary
{
  readonly id: string;
  readonly name: string;
  readonly kind: ProviderKind;
  readonly baseUrl: string;
  readonly isDefault: boolean;
  /**
   * Pi's own catalog owns this provider's models (a hosted kind or a known provider's base URL): manual model settings are
   * hidden then.
   */
  readonly catalogManaged: boolean;
  readonly auth: PiProviderAuthStatus;
  readonly authMethods: readonly PiAuthMethod[];
  readonly models: readonly PiProviderModelSummary[];
  readonly selectedModelId: string | null;
}
