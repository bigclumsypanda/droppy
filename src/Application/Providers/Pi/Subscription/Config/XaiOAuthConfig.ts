/**
 * Mirrors the public client upstream Pi uses (no client secret exists: protocol facts, not Droppy secrets). The access
 * token is sent to `api.x.ai` as the API key.
 */
export const XAI_CLIENT_ID = "b1a00492-073a-47ea-816f-4c329264a828";
export const XAI_SCOPE = "openid profile email offline_access grok-cli:access api:access";
export const XAI_DEVICE_CODE_URL = "https://auth.x.ai/oauth2/device/code";
export const XAI_TOKEN_URL = "https://auth.x.ai/oauth2/token";
/** Upstream's `referrer`, so the shared client is treated like Pi's own sign-ins. */
export const XAI_REFERRER = "pi";
/** RFC 8628: poll every five seconds unless the server says otherwise, five more after `slow_down`. */
export const XAI_DEFAULT_POLL_SECONDS = 5;
export const XAI_SLOW_DOWN_SECONDS = 5;
/** Assumed when a token response leaves `expires_in` out. */
export const XAI_DEFAULT_TOKEN_SECONDS = 3600;
export const XAI_API_HOST = "api.x.ai";
