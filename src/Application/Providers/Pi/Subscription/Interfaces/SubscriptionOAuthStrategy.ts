import type { Credential } from "@earendil-works/pi-ai";

import type { SubscriptionOAuthLoginInput } from "../Types/SubscriptionOAuthLoginInput";

/**
 * Owns only the interactive part Pi marks Node-only (browser and loopback redirect); refresh, request auth and
 * inference stay on Pi. A strategy never sees nor persists a stored credential; the caller stores what it returns.
 */
export interface SubscriptionOAuthStrategy
{
  login(input: SubscriptionOAuthLoginInput): Promise<Credential>;
}
