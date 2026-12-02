/**
 * `browser`: a sign-in that hands Droppy a key (OpenRouter); `subscription`: an account signed in through the browser
 * (ChatGPT, SuperGrok); `none`: a server on this computer.
 */
export type ProviderSignIn = "api-key" | "browser" | "subscription" | "none";
