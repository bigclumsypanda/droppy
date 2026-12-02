export interface ProviderTrustRules
{
  /** Explicit configuration, never document-controlled. */
  readonly allowCustomEndpoint?: boolean;
  /** Reserved for a future, explicitly local-only certificate exception. */
  readonly acceptInvalidCertificates?: false;
}
