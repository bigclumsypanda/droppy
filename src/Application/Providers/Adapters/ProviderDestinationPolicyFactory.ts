import type { ProviderProfile } from "@/Application/Ports/Interfaces/ProviderProfile";
import type { ProviderKind } from "@/Application/Ports/Types/ProviderKind";
import { CHATGPT_TOKEN_URL } from "@/Application/Providers/Pi/Subscription/Config/ChatGptOAuthConfig";
import { XAI_API_HOST, XAI_TOKEN_URL } from "@/Application/Providers/Pi/Subscription/Config/XaiOAuthConfig";
import type { ProviderDestinationPolicy } from "@/Application/Security/Interfaces/ProviderDestinationPolicy";
import { ProviderDestinationValidator } from "@/Application/Security/Paths/ProviderDestinationValidator";

export class ProviderDestinationPolicyFactory
{
  static create(profile: ProviderProfile): ProviderDestinationPolicy
  {
    const origin = ProviderDestinationValidator.normalizeProviderOrigin(profile.baseUrl);
    const host = new URL(profile.baseUrl).hostname;
    const endpointMode = profile.endpointMode ?? ProviderDestinationPolicyFactory.inferEndpointMode(profile.kind, host);

    if (ProviderDestinationValidator.isLoopbackProviderHost(host)) {
      if (
        profile.kind !== "local"
        && endpointMode !== "local"
        && profile.kind !== "openai-compatible"
      ) {
        throw new TypeError("loopback provider endpoints must use local or compatible provider mode");
      }

      return { allowedOrigins: [], allowLocalInference: true };
    }

    if (profile.kind === "local" || endpointMode === "local") {
      throw new TypeError("local provider endpoints must target loopback");
    }

    const knownOrigin = ProviderDestinationPolicyFactory.knownHostedOrigin(profile.kind);

    if (knownOrigin !== undefined && endpointMode !== "custom" && origin !== knownOrigin) {
      throw new TypeError(`${profile.kind} hosted profiles must use ${knownOrigin} or explicitly select custom mode`);
    }

    return { allowedOrigins: [origin, ...ProviderDestinationPolicyFactory.subscriptionOrigins(profile.kind, host)], allowLocalInference: false };
  }

  /**
   * First-party OAuth token hosts a subscription login exchanges its code against: on the profile policy so the token
   * request uses the native transport instead of depending on CORS. No third-party origin is ever added here.
   */
  private static subscriptionOrigins(kind: ProviderKind, host: string): readonly string[]
  {
    // xAI's SuperGrok sign-in runs on a compatible profile of its API host; its device and token endpoints share one origin.
    if (host === XAI_API_HOST) {
      return [new URL(XAI_TOKEN_URL).origin];
    }

    if (kind === "codex") {
      return [new URL(CHATGPT_TOKEN_URL).origin];
    }

    return [];
  }

  private static inferEndpointMode(kind: ProviderKind, host: string): "hosted" | "custom" | "local"
  {
    if (ProviderDestinationValidator.isLoopbackProviderHost(host) || kind === "local") {
      return "local";
    }

    if (kind === "openai-compatible") {
      return "custom";
    }

    return "hosted";
  }

  private static knownHostedOrigin(kind: ProviderKind): string | undefined
  {
    if (kind === "openai") {
      return "https://api.openai.com";
    }

    if (kind === "anthropic") {
      return "https://api.anthropic.com";
    }

    if (kind === "google") {
      return "https://generativelanguage.googleapis.com";
    }

    if (kind === "codex") {
      return "https://chatgpt.com";
    }

    return undefined;
  }
}
