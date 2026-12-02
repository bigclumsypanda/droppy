import type { Credential, OAuthCredential } from "@earendil-works/pi-ai";

import type { OAuthCallbackRequest } from "@/Application/Ports/Types/OAuthCallbackRequest";
import { SUBSCRIPTION_OAUTH_CALLBACK_TIMEOUT_MS } from "../Config/SubscriptionOAuthConfig";
import type { SubscriptionOAuthStrategy } from "../Interfaces/SubscriptionOAuthStrategy";
import type { OAuthTokenResponse } from "../Types/OAuthTokenResponse";
import type { SubscriptionOAuthLoginInput } from "../Types/SubscriptionOAuthLoginInput";
import { SubscriptionOAuthCallbackParser } from "./SubscriptionOAuthCallbackParser";
import { SubscriptionOAuthPkceFactory } from "./SubscriptionOAuthPkceFactory";
import { SubscriptionOAuthTokenReader } from "./SubscriptionOAuthTokenReader";

/**
 * Only the interactive redirect capture runs here: PKCE via WebCrypto, the browser via the native loopback port, the
 * code exchange via `fetch`; no `node:http` server is ever needed in the renderer. A pasted redirect URL or bare code is
 * accepted when the browser cannot return to the app on its own.
 */
export abstract class LoopbackOAuthStrategy implements SubscriptionOAuthStrategy
{
  async login(input: SubscriptionOAuthLoginInput): Promise<Credential>
  {
    input.signal.throwIfAborted();

    const pkce = await SubscriptionOAuthPkceFactory.createPkcePair();
    const state = SubscriptionOAuthPkceFactory.createState();
    const session = await input.loopback.beginOAuthCallback(this.callbackRequest());

    try {
      const authorizeUrl = this.authorizeUrl(session.redirectUrl, pkce.challenge, state);
      input.interaction.notify({ type: "auth-url", url: authorizeUrl });
      await this.openBrowser(input, authorizeUrl);

      const code = await this.waitForCode(input, session.sessionId, state);

      // Release the one-shot listener before the network exchange: the code is captured, so the socket must not be held for
      // the token request. The `finally` below is a backstop for exchange/abort failures (cancel is idempotent).
      await input.loopback.cancelOAuthCallback(session.sessionId).catch(() => undefined);

      return await this.exchange(input, code, session.redirectUrl, pkce.verifier, state);
    } finally {
      await input.loopback.cancelOAuthCallback(session.sessionId).catch(() => undefined);
    }
  }

  protected abstract authorizeUrl(redirectUri: string, challenge: string, state: string): string;
  protected abstract tokenRequest(code: string, redirectUri: string, verifier: string, state: string): { readonly url: string; readonly init: RequestInit };
  protected abstract credentialExtras(tokens: OAuthTokenResponse): Record<string, unknown>;
  /**
   * Must match the provider's registered redirect URI: public subscription clients reject any other before a login screen
   * is shown.
   */
  protected abstract callbackRequest(): OAuthCallbackRequest;

  protected async exchange(input: SubscriptionOAuthLoginInput, code: string, redirectUri: string, verifier: string, state: string): Promise<Credential>
  {
    const request = this.tokenRequest(code, redirectUri, verifier, state);
    const response = await input.fetchImpl(request.url, { ...request.init, signal: input.signal });

    if (!response.ok) {
      throw new Error(`subscription token exchange failed (HTTP ${response.status})`);
    }

    return this.toCredential(SubscriptionOAuthTokenReader.read(await response.json()));
  }

  /** The default requires the `state` that was sent. */
  protected callbackCode(url: string, state: string): string
  {
    return SubscriptionOAuthCallbackParser.parseCallbackUrl(url, state);
  }

  private async openBrowser(input: SubscriptionOAuthLoginInput, url: string): Promise<void>
  {
    try {
      await input.loopback.openExternalUrl(url);
    } catch {
      // The dialog already shows the link: a failed browser open only costs the user one click.
    }
  }

  private async waitForCode(input: SubscriptionOAuthLoginInput, sessionId: string, state: string): Promise<string>
  {
    const callback = input.loopback
      .awaitOAuthCallback(sessionId, SUBSCRIPTION_OAUTH_CALLBACK_TIMEOUT_MS)
      .then((url) => this.callbackCode(url, state));

    const manual = input.interaction
      .prompt({
        type: "manual-code",
        // Fallback: the auth dialog shows the localized `provider.auth.manualCodePrompt` / `manualCodePlaceholder`, so this layer
        // stays i18n-free.
        message: "The browser did not return here automatically. Paste the full redirect URL or the authorization code.",
        placeholder: "code or https://…",
      })
      .then((text) => SubscriptionOAuthCallbackParser.parseManualCode(text, state));

    try {
      return await LoopbackOAuthStrategy.raceWithAbort(input.signal, [callback, manual]);
    } finally {
      // The race leaves the loser pending: mark both handled so a late rejection is not unhandled. The native listener is
      // released by the caller; the manual prompt has no abort signal by design and is cleared by the auth session.
      void callback.catch(() => undefined);
      void manual.catch(() => undefined);
    }
  }

  private toCredential(tokens: OAuthTokenResponse): OAuthCredential
  {
    return {
      type: "oauth",
      access: tokens.accessToken,
      refresh: tokens.refreshToken,
      expires: tokens.expiresAt,
      ...this.credentialExtras(tokens),
    };
  }

  private static async raceWithAbort(signal: AbortSignal, contenders: readonly Promise<string>[]): Promise<string>
  {
    if (signal.aborted) {
      signal.throwIfAborted();
    }

    let onAbort: (() => void) | undefined;

    try {
      return await Promise.race([
        ...contenders,
        new Promise<never>((_, reject) => {
          onAbort = () => reject(new Error("subscription login was cancelled"));
          signal.addEventListener("abort", onAbort, { once: true });
        }),
      ]);
    } finally {
      if (onAbort !== undefined) {
        signal.removeEventListener("abort", onAbort);
      }
    }
  }
}
