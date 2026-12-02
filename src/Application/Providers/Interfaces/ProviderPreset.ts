import type { ProviderKind } from "@/Application/Ports/Types/ProviderKind";

import type { ProviderSignIn } from "../Types/ProviderSignIn";

export interface ProviderPresetHost
{
  readonly host: string;
  readonly path: string;
}

/**
 * Saved profiles carry no preset id: a profile is recognised by its kind and address (`ProviderPresetMatcher`), so
 * profiles saved before the catalogue existed find their preset too.
 */
export interface ProviderPreset
{
  readonly id: string;
  /** The same in every language. */
  readonly name: string;
  readonly kind: ProviderKind;
  /** Empty for the user's own server. */
  readonly baseUrl: string;
  /** The one offered first first. */
  readonly signIn: readonly ProviderSignIn[];
  readonly keyUrl?: string;
  /** For compatible profiles. */
  readonly hosts?: readonly ProviderPresetHost[];
}
