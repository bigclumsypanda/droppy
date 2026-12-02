export interface ProviderDestinationPolicy
{
  /** Origins the user configured, normalized: `"https://api.openai.com"`, `"https://llm.internal:8443"`. */
  readonly allowedOrigins: readonly string[];
  /** localhost/127.0.0.1/[::1]. */
  readonly allowLocalInference: boolean;
}
