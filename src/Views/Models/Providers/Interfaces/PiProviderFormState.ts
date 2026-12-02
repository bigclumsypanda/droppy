import type { ProviderPreset } from "@/Application/Providers/Interfaces/ProviderPreset";
import type { ProviderSignIn } from "@/Application/Providers/Types/ProviderSignIn";

/** The API key typed here is used once to sign in after the profile is saved and is never kept anywhere else. */
export interface PiProviderFormState
{
  readonly id: string | null;
  readonly preset: ProviderPreset | null;
  readonly name: string;
  /** The preset's endpoint, the profile's own address when edited, or the server address typed. */
  readonly baseUrl: string;
  readonly signIn: ProviderSignIn;
  readonly key: string;
}
