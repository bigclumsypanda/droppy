import { SecurityError } from "@/Application/Errors/SecurityError";

import type { ProviderDestination } from "../Interfaces/ProviderDestination";
import type { ProviderDestinationPolicy } from "../Interfaces/ProviderDestinationPolicy";
import { StringRedactor } from "../Redaction/StringRedactor";
import { ProviderUrlInspector } from "./ProviderUrlInspector";

/**
 * Endpoints are user configuration; SVG/document content must never be able to select a network host. Every URL that
 * leaves the machine passes `validateDestination` first.
 * - Hosted providers: only origins the user configured; `https://host` and `https://host:443` are the same origin.
 * - Local inference: `localhost`/`127.0.0.1`/`[::1]` on any port, a separate explicitly enabled category, never
 *   "any local host" and never applicable to SVG content.
 * A redirect target must itself validate; a prepared request's destination is pinned at prepare time.
 */
export class ProviderDestinationValidator
{
  static isLoopbackProviderHost(host: string): boolean
  {
    return ProviderUrlInspector.isLoopbackHost(host);
  }

  static normalizeProviderOrigin(rawUrl: string): string
  {
    let parsed: URL;

    try {
      parsed = new URL(rawUrl);
    } catch {
      throw ProviderUrlInspector.destinationError(rawUrl, "not a parseable URL");
    }

    const scheme = parsed.protocol.slice(0, -1);

    if (scheme !== "http" && scheme !== "https") {
      throw ProviderUrlInspector.destinationError(rawUrl, "unsupported scheme — only http/https are allowed");
    }

    if (parsed.hostname === "") {
      throw ProviderUrlInspector.destinationError(rawUrl, "URL has no host");
    }

    if (parsed.username !== "" || parsed.password !== "") {
      throw ProviderUrlInspector.destinationError(rawUrl, "embedded credentials are not allowed");
    }

    if (parsed.hash !== "") {
      throw ProviderUrlInspector.destinationError(rawUrl, "URL fragments are not allowed");
    }

    const credentialQuery = ProviderUrlInspector.containsCredentialQuery(parsed);

    if (credentialQuery !== null) {
      throw ProviderUrlInspector.destinationError(rawUrl, `credential-like query parameter '${credentialQuery}' is not allowed`);
    }

    return ProviderUrlInspector.normalizedOrigin(parsed);
  }

  /**
   * Throws `SecurityError` `destination.invalid` for unsupported schemes (`file:`, `javascript:`, `data:`, …), embedded
   * credentials, missing hosts and origins outside the policy.
   */
  static validateDestination(rawUrl: string, policy: ProviderDestinationPolicy): ProviderDestination
  {
    let parsed: URL;

    try {
      parsed = new URL(rawUrl);
    } catch {
      throw ProviderUrlInspector.destinationError(rawUrl, "not a parseable URL");
    }

    const scheme = parsed.protocol.slice(0, -1);

    if (scheme !== "http" && scheme !== "https") {
      throw ProviderUrlInspector.destinationError(rawUrl, `unsupported scheme '${scheme}:' — only http/https are allowed`);
    }

    if (parsed.username !== "" || parsed.password !== "") {
      throw ProviderUrlInspector.destinationError(rawUrl, "embedded credentials (user:pass@host) are not allowed");
    }

    if (parsed.hash !== "") {
      throw ProviderUrlInspector.destinationError(rawUrl, "URL fragments are not allowed in provider requests");
    }

    const credentialQuery = ProviderUrlInspector.containsCredentialQuery(parsed);

    if (credentialQuery !== null) {
      throw ProviderUrlInspector.destinationError(rawUrl, `credential-like query parameter '${credentialQuery}' is not allowed`);
    }

    const host = parsed.hostname;

    if (host === "") {
      throw ProviderUrlInspector.destinationError(rawUrl, "URL has no host");
    }

    if (ProviderDestinationValidator.isLoopbackProviderHost(host)) {
      if (!policy.allowLocalInference) {
        throw ProviderUrlInspector.destinationError(rawUrl, "local inference endpoints are disabled by policy");
      }

      return {
        url: parsed.href,
        origin: ProviderUrlInspector.normalizedOrigin(parsed),
        scheme,
        host,
        isLocalInference: true,
        ...(scheme === "http" ? { warning: "insecure-local-http" as const } : {}),
      };
    }

    if (scheme === "http") {
      throw ProviderUrlInspector.destinationError(rawUrl, "non-local HTTP endpoints are not allowed; use HTTPS");
    }

    const origin = ProviderUrlInspector.normalizedOrigin(parsed);

    if (!policy.allowedOrigins.includes(origin)) {
      throw ProviderUrlInspector.destinationError(rawUrl, `origin '${origin}' is not in the configured provider policy`);
    }

    return { url: parsed.href, origin, scheme, host, isLocalInference: false };
  }

  /** A redirect target must itself satisfy the policy: an approved original host is never enough. */
  static assertRedirectAllowed(from: ProviderDestination, redirectTarget: string, policy: ProviderDestinationPolicy): ProviderDestination
  {
    let resolvedTarget: string;

    try {
      resolvedTarget = new URL(redirectTarget, from.url).href;
    } catch {
      throw ProviderUrlInspector.destinationError(redirectTarget, "redirect target is not a parseable URL");
    }

    try {
      return ProviderDestinationValidator.validateDestination(resolvedTarget, policy);
    } catch (error) {
      if (error instanceof SecurityError) {
        throw SecurityError.invalidDestination(StringRedactor.redactString(`Redirect from '${from.origin}' rejected: ${error.message}`), ProviderUrlInspector.redactProviderUrl(redirectTarget));
      }

      throw error;
    }
  }
}
