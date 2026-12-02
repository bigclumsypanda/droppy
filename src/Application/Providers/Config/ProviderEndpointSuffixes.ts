import type { ProviderKind } from "@/Application/Ports/Types/ProviderKind";

/**
 * Paths people paste with a provider's address that its SDK adds itself: Anthropic's appends `/v1/messages` to its base
 * (`…/v1/messages` pasted became `…/v1/messages/v1/messages`, a 404); OpenAI's and compatible servers' append
 * `/chat/completions` or `/responses` to a `/v1` base. Longest first; Google keeps its address as entered.
 */
export const PROVIDER_ENDPOINT_SUFFIXES: Readonly<Partial<Record<ProviderKind, readonly string[]>>> = {
  anthropic: ["/v1/messages", "/v1/models", "/messages", "/v1"],
  openai: ["/chat/completions", "/responses", "/models"],
  "openai-compatible": ["/chat/completions", "/responses", "/models"],
  local: ["/chat/completions", "/responses", "/models"],
};
