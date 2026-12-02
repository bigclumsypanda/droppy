import type { Credential, FetchFunction } from "@earendil-works/pi-ai";

export interface PiModelDiscoveryInput
{
  readonly baseUrl: string;
  /** A keyless local endpoint passes `undefined`. */
  readonly credential: Credential | undefined;
  readonly signal: AbortSignal;
  /** Falls back to `globalThis.fetch`. */
  readonly fetch?: FetchFunction;
}
