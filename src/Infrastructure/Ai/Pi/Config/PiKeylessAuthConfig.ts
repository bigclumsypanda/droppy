/**
 * Pi's OpenAI-compatible API will not build a client without a non-empty api key, even for a keyless local
 * endpoint. Droppy passes this sentinel and strips the resulting `Authorization` header in the request pipeline, so
 * no fabricated credential ever reaches the server.
 */
export const PI_KEYLESS_API_KEY_PLACEHOLDER = "unused";

export const PI_KEYLESS_AUTHORIZATION_HEADER = "authorization";
