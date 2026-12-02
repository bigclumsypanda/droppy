import type { FetchFunction } from "@earendil-works/pi-ai";

import type { PiDiscoveredModel } from "./PiDiscoveredModel";

export interface PiLocalBackendDetectionInput
{
  readonly baseUrl: string;
  /** Already listed from `/models`, for `owned_by` signals. */
  readonly models: readonly PiDiscoveredModel[];
  /** A short timeout is used when omitted. */
  readonly signal?: AbortSignal;
  /** Falls back to `globalThis.fetch`. */
  readonly fetch?: FetchFunction;
}
