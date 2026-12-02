export interface ProviderProfileUrlValidation
{
  /** For host-change decisions; default ports removed. */
  readonly origin: string;
  readonly isLocalInference: boolean;
  /** Local HTTP is allowed; callers should explain the reduced transport trust. */
  readonly warning?: "insecure-local-http";
}
