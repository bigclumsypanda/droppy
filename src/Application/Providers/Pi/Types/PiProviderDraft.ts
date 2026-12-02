import type { ProviderKind } from "@/Application/Ports/Types/ProviderKind";

/** Secrets never travel here: API keys go through `PiAuthPort.login`, and removing a credential is a separate action. */
export interface PiProviderDraft
{
  readonly id: string | null;
  readonly name: string;
  readonly kind: ProviderKind;
  readonly baseUrl: string;
}
