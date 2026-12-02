export interface ProviderDestination
{
  /** As `new URL(...)` serializes it. */
  readonly url: string;
  /** `scheme://host[:port]`, default ports removed. */
  readonly origin: string;
  readonly scheme: "http" | "https";
  readonly host: string;
  readonly isLocalInference: boolean;
  /** HTTP is allowed only for loopback inference, and is warned. */
  readonly warning?: "insecure-local-http";
}
