import { BEARER_PATTERN, MIN_KNOWN_SECRET_LENGTH, TOKEN_QUERY_PATTERN } from "../Config/McpConfig";

/**
 * Remote MCP errors can echo request headers or URLs. Patterns only catch a secret in shapes they recognize
 * (`Bearer <token>`, a known query param), so callers pass the secret they resolved for this attempt: its literal value
 * is redacted wherever it appears.
 */
export class McpErrorSanitizer
{
  static message(error: unknown, knownSecrets: readonly (string | null)[] = []): string
  {
    const raw = error instanceof Error ? error.message : String(error);

    const withKnownSecretsRedacted = knownSecrets.reduce<string>((message, secret) => {
      if (secret === null || secret.length < MIN_KNOWN_SECRET_LENGTH) {
        return message;
      }

      return message.split(secret).join("[redacted]");
    }, raw);

    return McpErrorSanitizer.redact(withKnownSecretsRedacted).slice(0, 500);
  }

  /** `text` with bearer tokens and token query parameters redacted, at its full length. */
  static redact(text: string): string
  {
    return text.replace(BEARER_PATTERN, "Bearer [redacted]").replace(TOKEN_QUERY_PATTERN, "$1[redacted]");
  }
}
