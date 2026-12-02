import { PI_ARGUMENT_WORD_SEPARATOR, PI_RUNTIME_OWNED_ARGUMENTS } from "../Config/PiToolIoRules";

/**
 * Small models send near-miss arguments (`layer_id` for `layerId`, an array serialized into a string, app-owned fields),
 * each costing a failed call. Only unambiguous cases are fixed; anything else reaches strict validation unchanged.
 */
export class PiToolArgumentNormalizer
{
  static normalize(args: unknown, schema: Readonly<Record<string, unknown>>): unknown
  {
    if (typeof args !== "object" || args === null || Array.isArray(args)) {
      return args;
    }

    const properties = PiToolArgumentNormalizer.properties(schema);
    const normalized: Record<string, unknown> = {};

    for (const [rawKey, value] of Object.entries(args)) {
      if (PI_RUNTIME_OWNED_ARGUMENTS.has(rawKey)) {
        continue;
      }

      const key = PiToolArgumentNormalizer.resolveKey(rawKey, properties);

      if (key === null || normalized[key] !== undefined) {
        continue;
      }

      normalized[key] = PiToolArgumentNormalizer.parseEmbeddedJson(value, properties[key]);
    }

    return normalized;
  }

  private static properties(schema: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>>
  {
    const properties = schema["properties"];

    return typeof properties === "object" && properties !== null ? properties as Record<string, unknown> : {};
  }

  /** Exact key or its camelCase form; unknown keys are dropped (null). */
  private static resolveKey(rawKey: string, properties: Readonly<Record<string, unknown>>): string | null
  {
    if (Object.hasOwn(properties, rawKey)) {
      return rawKey;
    }

    const camel = rawKey.replace(PI_ARGUMENT_WORD_SEPARATOR, (_match, letter: string) => letter.toUpperCase());

    return Object.hasOwn(properties, camel) ? camel : null;
  }

  /** `"[...]"` / `"{...}"` strings become JSON when the schema expects an array/object. */
  private static parseEmbeddedJson(value: unknown, propertySchema: unknown): unknown
  {
    if (typeof value !== "string" || typeof propertySchema !== "object" || propertySchema === null) {
      return value;
    }

    const expected = (propertySchema as Record<string, unknown>)["type"];
    const wantsArray = expected === "array";
    const wantsObject = expected === "object";

    if (!wantsArray && !wantsObject) {
      return value;
    }

    try {
      const parsed: unknown = JSON.parse(value);
      const matches = wantsArray ? Array.isArray(parsed) : typeof parsed === "object" && parsed !== null && !Array.isArray(parsed);

      return matches ? parsed : value;
    } catch {
      return value;
    }
  }
}
