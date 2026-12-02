import type { WebSearchResult } from "@/Application/Workspace/Interfaces/WebSearchAnswer";

/**
 * `empty` is a real "nothing found" the engine said itself; a refusal (bot check, consent wall, error, unreadable
 * page) says nothing about the web.
 */
export type EngineOutcome = { readonly kind: "results"; readonly results: readonly WebSearchResult[] } | { readonly kind: "empty" } | {
  readonly kind: "refused";
  readonly reason: string;
  readonly retryAfterMs?: number;
};
