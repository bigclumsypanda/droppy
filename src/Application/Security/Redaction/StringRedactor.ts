import { AUTHORIZATION_TOKEN_PATTERN, CREDENTIAL_FIELD_NAME_PATTERN, INLINE_CREDENTIAL_PAIR_PATTERN, REDACTED_LABEL, SENSITIVE_HEADER_NAMES } from "../Config/RedactionConfig";

/**
 * Everything that can see credential-like values (provider errors, diagnostics, logs, serialized errors) routes them
 * through here, so a key or token never survives into logs, error payloads or persisted state. Two layers:
 * - field-name redaction (`isCredentialLikeField`, `redactHeaders`, `redactUnknown`): credential-style fields are
 *   replaced wholesale, even when the value is unknown;
 * - value redaction (`redactString`): known secrets and `Bearer …` / `Basic …` tokens are masked inside free text.
 */
export class StringRedactor
{
  static isCredentialLikeField(name: string): boolean
  {
    const normalized = name.replace(/([a-z\d])([A-Z])/gu, "$1-$2").toLowerCase();

    return SENSITIVE_HEADER_NAMES.has(normalized) || CREDENTIAL_FIELD_NAME_PATTERN.test(normalized);
  }

  /** Known secret values, `Bearer`/`Basic` tokens and inline `key=value` credential pairs. */
  static redactString(value: string, secrets?: readonly string[]): string
  {
    let redacted = value;

    for (const secret of secrets ?? []) {
      if (secret.length > 0) {
        redacted = redacted.split(secret).join(REDACTED_LABEL);
      }
    }

    redacted = redacted.replace(AUTHORIZATION_TOKEN_PATTERN, `$1 ${REDACTED_LABEL}`);
    redacted = redacted.replace(INLINE_CREDENTIAL_PAIR_PATTERN, REDACTED_LABEL);

    return redacted;
  }

  /** A copy: credential headers become `[REDACTED]`, other known-secret traces are masked. */
  static redactHeaders(headers: Readonly<Record<string, string>>, secrets?: readonly string[]): Record<string, string>
  {
    const redacted: Record<string, string> = {};

    for (const [name, value] of Object.entries(headers)) {
      redacted[name] = StringRedactor.isCredentialLikeField(name) ? REDACTED_LABEL : StringRedactor.redactString(value, secrets);
    }

    return redacted;
  }

  /** Numbers, booleans and null pass through. */
  static redactUnknown(value: unknown, secrets?: readonly string[]): unknown
  {
    if (typeof value === "string") {
      return StringRedactor.redactString(value, secrets);
    }

    if (Array.isArray(value)) {
      return value.map((entry) => StringRedactor.redactUnknown(entry, secrets));
    }

    if (typeof value === "object" && value !== null) {
      const redacted: Record<string, unknown> = {};

      for (const [key, entry] of Object.entries(value)) {
        redacted[key] = StringRedactor.isCredentialLikeField(key) ? REDACTED_LABEL : StringRedactor.redactUnknown(entry, secrets);
      }

      return redacted;
    }

    return value;
  }
}
