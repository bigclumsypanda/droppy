import { describe, expect, it } from "vitest";

import { ChatGptSubscriptionStrategy } from "@/Application/Providers/Pi/Subscription/Models/ChatGptSubscriptionStrategy";
import { OpenRouterSignInStrategy } from "@/Application/Providers/Pi/Subscription/Models/OpenRouterSignInStrategy";
import { SubscriptionOAuthStrategyFactory } from "@/Application/Providers/Pi/Subscription/Models/SubscriptionOAuthStrategyFactory";
import { XaiSubscriptionStrategy } from "@/Application/Providers/Pi/Subscription/Models/XaiSubscriptionStrategy";

describe("SubscriptionOAuthStrategyFactory", () => {
  it("selects the subscription flow by kind, or by the built-in provider a compatible address belongs to", () => {
    expect(SubscriptionOAuthStrategyFactory.forProvider("codex", undefined)).toBeInstanceOf(ChatGptSubscriptionStrategy);
    expect(SubscriptionOAuthStrategyFactory.forProvider("openai-compatible", "xai")).toBeInstanceOf(XaiSubscriptionStrategy);
    expect(SubscriptionOAuthStrategyFactory.forProvider("openai-compatible", "openrouter")).toBeInstanceOf(OpenRouterSignInStrategy);
  });

  it("offers no browser sign-in for key-only providers", () => {
    expect(SubscriptionOAuthStrategyFactory.forProvider("openai", undefined)).toBeUndefined();
    // Claude takes an API key only: a third-party app may not sign in with a Claude subscription.
    expect(SubscriptionOAuthStrategyFactory.forProvider("anthropic", undefined)).toBeUndefined();
    expect(SubscriptionOAuthStrategyFactory.forProvider("google", undefined)).toBeUndefined();
    expect(SubscriptionOAuthStrategyFactory.forProvider("openai-compatible", "deepseek")).toBeUndefined();
    expect(SubscriptionOAuthStrategyFactory.forProvider("local", undefined)).toBeUndefined();
  });
});
