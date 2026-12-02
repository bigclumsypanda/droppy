import type { Credential } from "@earendil-works/pi-ai";

import type { PiAuthInteraction } from "../Types/PiAuthInteraction";

/**
 * Auth-only helper for provider OAuth flows upstream Pi marks Node-only: it has no agent, chat, filesystem, shell,
 * project or MCP authority. `PiAuthService` routes only the login/refresh of Pi's own provider OAuth through it. Without
 * a helper, `PiAuthPort` reports `oauth-requires-auth-helper`.
 */
export interface PiAuthHelperPort
{
  login(input: PiAuthHelperLoginInput): Promise<Credential>;
  refresh(providerId: string, credential: Credential, signal: AbortSignal): Promise<Credential>;
}

export interface PiAuthHelperLoginInput
{
  readonly providerId: string;
  readonly interaction: PiAuthInteraction;
  readonly signal: AbortSignal;
}
