import type { ProviderTimeouts } from "@/Application/Ports/Interfaces/ProviderTimeouts";

export interface ProviderTimeoutPolicy
{
  /** Model discovery. */
  readonly list: ProviderTimeouts;
  /** Connection/header budget and idle budget for generation streams. */
  readonly stream: ProviderTimeouts;
  /** An explicit connection check. */
  readonly testConnection: ProviderTimeouts;
}
