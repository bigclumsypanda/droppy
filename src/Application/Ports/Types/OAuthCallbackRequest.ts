/**
 * Ephemeral port by default. Third-party public clients (the ChatGPT subscription login) accept only their registered
 * redirect URIs, so those flows ask for the exact port and path; a fixed port is advertised as `localhost` while the
 * socket stays bound to `127.0.0.1`.
 */
export interface OAuthCallbackRequest
{
  /** For example `1455`; ephemeral when omitted. */
  readonly port?: number;
  /** Defaults to `"/callback"`. */
  readonly path?: string;
}
