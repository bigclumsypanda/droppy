/**
 * Provider-specific requirements (account-specific base URL, extra headers, OAuth access token) are kept, not flattened
 * into a string key.
 */
export interface PiRequestAuth
{
  readonly apiKey?: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly baseUrl?: string;
  readonly source?: string;
}
