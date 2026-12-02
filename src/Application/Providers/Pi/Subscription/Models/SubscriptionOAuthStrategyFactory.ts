import type { ProviderKind } from "@/Application/Ports/Types/ProviderKind";
import type { SubscriptionOAuthStrategy } from "../Interfaces/SubscriptionOAuthStrategy";
import { ChatGptSubscriptionStrategy } from "./ChatGptSubscriptionStrategy";
import { OpenRouterSignInStrategy } from "./OpenRouterSignInStrategy";
import { XaiSubscriptionStrategy } from "./XaiSubscriptionStrategy";

/**
 * By the profile's kind, or for a compatible profile by the Pi built-in provider its address belongs to. Anthropic has
 * none: its terms do not let a third-party app sign in with a Claude subscription, so Claude takes an API key.
 */
export class SubscriptionOAuthStrategyFactory
{
  static forProvider(kind: ProviderKind, baseProviderId: string | undefined): SubscriptionOAuthStrategy | undefined
  {
    if (kind === "codex") {
      return new ChatGptSubscriptionStrategy();
    }

    if (baseProviderId === "xai") {
      return new XaiSubscriptionStrategy();
    }

    if (baseProviderId === "openrouter") {
      return new OpenRouterSignInStrategy();
    }

    return undefined;
  }
}
