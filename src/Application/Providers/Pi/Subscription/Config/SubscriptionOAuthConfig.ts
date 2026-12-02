/** The callback wait matches the native loopback backstop, so the renderer gives up when the listener closes its socket. */
export const SUBSCRIPTION_OAUTH_CALLBACK_TIMEOUT_MS = 300_000;
export const SUBSCRIPTION_OAUTH_PKCE_BYTES = 32;
export const SUBSCRIPTION_OAUTH_STATE_BYTES = 16;
/** Subtracted from `expires_in` (as upstream Pi does), so a token refreshes before a request meets it dead. */
export const SUBSCRIPTION_OAUTH_EXPIRY_SKEW_MS = 5 * 60_000;
