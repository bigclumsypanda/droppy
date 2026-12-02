import type { ProviderHttpClientOptions } from "@/Application/Ports/Interfaces/ProviderHttpClientOptions";
import type { ProviderFetch } from "@/Application/Ports/Types/ProviderFetch";
import type { ProviderDestinationPolicy } from "@/Application/Security/Interfaces/ProviderDestinationPolicy";

export interface ProviderHttpPort
{
  /** Safe to pass to an AI SDK provider; never changes globalThis.fetch. */
  createFetch(policy: ProviderDestinationPolicy, options?: ProviderHttpClientOptions): ProviderFetch;
}
