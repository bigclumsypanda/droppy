export const STRING = { type: "string" };
export const NON_NEGATIVE_INTEGER = { type: "integer", minimum: 0 };

/** Must never appear in tool input. */
export const CREDENTIAL_LIKE_KEYS: ReadonlySet<string> = new Set([
  "apikey",
  "api-key",
  "api_key",
  "baseurl",
  "base-url",
  "base_url",
  "credential",
  "credentials",
  "secret",
  "secrets",
  "token",
  "tokens",
  "password",
  "authorization",
]);
