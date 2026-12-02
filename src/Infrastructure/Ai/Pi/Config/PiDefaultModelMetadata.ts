/** For custom/OpenAI-compatible models absent from Pi catalogs. */
export const PI_DEFAULT_MODEL_CONTEXT_WINDOW = 256000;

/**
 * Kept apart from the context fallback: pi-ai sends `maxTokens` as `max_tokens`/`max_completion_tokens`, and a
 * context-sized value overstates the real Max Output (256K against a 128K limit), so the provider rejects the request.
 */
export const PI_DEFAULT_MODEL_MAX_OUTPUT_TOKENS = 128000;

export const PI_DEFAULT_MODEL_INPUT: readonly ("text" | "image")[] = ["text", "image"];
