/**
 * Mirrors the public PKCE client Pi uses: no client secret exists, so these are protocol facts, not Droppy secrets.
 * `originator` stays `pi` so the shared client id is treated exactly like Pi's own logins.
 */
export const CHATGPT_AUTHORIZE_URL = "https://auth.openai.com/oauth/authorize";
export const CHATGPT_TOKEN_URL = "https://auth.openai.com/oauth/token";
export const CHATGPT_CLIENT_ID = "app_EMoamEEZ73f0CkXaXp7hrann";
export const CHATGPT_SCOPE = "openid profile email offline_access";
export const CHATGPT_ORIGINATOR = "pi";
export const CHATGPT_ACCOUNT_CLAIM = "https://api.openai.com/auth";
/**
 * Exact loopback redirect the public Codex client accepts (upstream Pi's `REDIRECT_URI`): a dynamic port is rejected
 * with an authentication error before any login screen.
 */
export const CHATGPT_REDIRECT_PORT = 1455;
export const CHATGPT_REDIRECT_PATH = "/auth/callback";
export const CHATGPT_REDIRECT_URI = `http://localhost:${CHATGPT_REDIRECT_PORT}${CHATGPT_REDIRECT_PATH}`;
