import { useState } from "react";

/**
 * Providers (notably local servers) report a different prompt size from turn to turn, and the display falls back to a
 * character estimate before a report, so the raw reading jumps back and forth: the highest reading is kept until
 * `scopeKey` (the chat) changes.
 */
export function useMonotonicTokenUsage<TUsage extends { readonly totalTokens?: number | undefined }>(usage: TUsage, scopeKey: string): TUsage
{
  const [peak, setPeak] = useState({ scopeKey, usage });
  const isNewScope = peak.scopeKey !== scopeKey;
  const hasGrown = (usage.totalTokens ?? 0) > (peak.usage.totalTokens ?? 0);

  if (isNewScope || hasGrown) {
    // Adjusting state while rendering is React's pattern for state derived from props.
    setPeak({ scopeKey, usage });

    return usage;
  }

  return peak.usage;
}
