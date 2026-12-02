import type { OAuthCallbackRequest } from "@/Application/Ports/Types/OAuthCallbackRequest";
import type { OAuthCallbackStart } from "@/Application/Ports/Types/OAuthCallbackStart";

/** The native side only opens `https` URLs and only binds `127.0.0.1`. */
export interface OAuthLoopbackPort
{
  openExternalUrl(url: string): Promise<void>;
  /** One-shot; answers its redirect URI. */
  beginOAuthCallback(request?: OAuthCallbackRequest): Promise<OAuthCallbackStart>;
  /** Answers the full loopback URL of the single callback. */
  awaitOAuthCallback(sessionId: string, timeoutMs?: number): Promise<string>;
  cancelOAuthCallback(sessionId: string): Promise<void>;
}
