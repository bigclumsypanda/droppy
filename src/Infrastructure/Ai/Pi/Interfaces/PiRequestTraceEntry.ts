/**
 * Sizes are JSON characters of the final wire payload; the shared-prefix fields compare with the previous request of
 * the same session, which is what provider prompt caches key on.
 */
export interface PiRequestTraceEntry
{
  readonly index: number;
  readonly at: string;
  readonly sessionId: string | null;
  readonly model: string;
  readonly api: string;
  readonly payloadChars: number;
  readonly systemChars: number;
  readonly toolsChars: number;
  readonly toolCount: number;
  readonly messageCount: number;
  /** System prompt and tool definitions byte-identical to the previous request. */
  readonly stableHead: boolean;
  readonly toolsHash: string;
  readonly systemHash: string;
  /** Byte-identical to the previous request. */
  readonly sharedMessages: number;
  /** Head + shared conversation items (a cache-hit upper bound). */
  readonly sharedPrefixChars: number;
  readonly sharedPrefixRatio: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  /** cacheRead / (input + cacheRead + cacheWrite) as reported by the provider. */
  cacheHitRatio: number;
  stopReason: string;
  durationMs: number;
  errorMessage: string | null;
  responseTextChars: number;
  responseThinkingChars: number;
  responseToolCalls: readonly string[];
  /** As Pi parsed them (a preview). */
  responseToolArguments: readonly string[];
  responsePreview: string;
  /** Kept only for the newest request of each session. */
  payload: string | null;
}
