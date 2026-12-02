import type { ProviderCapabilityOverrides } from "@/Application/Ports/Interfaces/ProviderCapabilityOverrides";
import type { ProviderCapabilityProfile } from "@/Application/Ports/Interfaces/ProviderCapabilityProfile";

/** Keeping automatic values beside overrides makes reset-to-automatic safe when provider metadata changes. */
export interface ProviderCapabilityLayers
{
  readonly automatic: ProviderCapabilityProfile;
  readonly overrides: ProviderCapabilityOverrides;
  readonly effective: ProviderCapabilityProfile;
}
