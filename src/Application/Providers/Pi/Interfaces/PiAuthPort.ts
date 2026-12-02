import type { PiAuthLoginRequest } from "../Types/PiAuthLoginRequest";
import type { PiAuthMethod } from "../Types/PiAuthMethod";
import type { PiAuthOutcome } from "../Types/PiAuthOutcome";
import type { PiAuthRefreshOutcome } from "../Types/PiAuthRefreshOutcome";

/**
 * The only auth boundary the UI talks to. OAuth is never reimplemented here: Node-only flows go through the auth-only
 * helper when one is configured, else a precise unsupported state is returned.
 */
export interface PiAuthPort
{
  getMethods(providerId: string): Promise<readonly PiAuthMethod[]>;
  login(request: PiAuthLoginRequest): Promise<PiAuthOutcome>;
  logout(providerId: string): Promise<void>;
  /** Where browser Pi cannot, the precise unsupported state is returned, never a fabricated key. */
  refresh(providerId: string, signal?: AbortSignal): Promise<PiAuthRefreshOutcome>;
}
