import { EMBEDDED_RASTER_CONFIG } from "../Config/EmbeddedRasterConfig";
import { EmbeddedRasterMissingError } from "./EmbeddedRasterMissingError";

/**
 * Tokens are content-addressed (hash + length), so the same image always gets the same token across turns and tools,
 * and a layer rewritten with the token keeps its exact bytes.
 */
export class EmbeddedRasterVault
{
  private static readonly byToken = new Map<string, string>();

  static elide(text: string): string
  {
    if (!text.includes("data:image/")) {
      return text;
    }

    return text.replace(EMBEDDED_RASTER_CONFIG.dataUriPattern, (dataUri) => {
      if (dataUri.length < EMBEDDED_RASTER_CONFIG.minElidedLength) {
        return dataUri;
      }

      const token = EmbeddedRasterVault.tokenOf(dataUri);
      EmbeddedRasterVault.byToken.set(token, dataUri);

      return `${EMBEDDED_RASTER_CONFIG.scheme}${token}`;
    });
  }

  /** @throws {EmbeddedRasterMissingError} When a token was never issued. */
  static restore(text: string): string
  {
    if (!text.includes(EMBEDDED_RASTER_CONFIG.scheme)) {
      return text;
    }

    return text.replace(EMBEDDED_RASTER_CONFIG.tokenPattern, (whole, token: string) => {
      const dataUri = EmbeddedRasterVault.byToken.get(token);

      if (dataUri === undefined) {
        throw new EmbeddedRasterMissingError(whole);
      }

      return dataUri;
    });
  }

  /** Returns the input when nothing changed. */
  static elideValue<T>(value: T): T
  {
    return EmbeddedRasterVault.mapStrings(value, (text) => EmbeddedRasterVault.elide(text));
  }

  /** @throws {EmbeddedRasterMissingError} When a token was never issued. */
  static restoreValue<T>(value: T): T
  {
    return EmbeddedRasterVault.mapStrings(value, (text) => EmbeddedRasterVault.restore(text));
  }

  /** A never-issued token becomes an error the model can act on. */
  static tryRestore<T>(value: T): { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: string }
  {
    try {
      return { ok: true, value: EmbeddedRasterVault.restoreValue(value) };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  }

  private static mapStrings<T>(value: T, map: (text: string) => string): T
  {
    if (typeof value === "string") {
      return map(value) as T;
    }

    if (Array.isArray(value)) {
      const mapped = value.map((item: unknown) => EmbeddedRasterVault.mapStrings(item, map));

      return (mapped.every((item, index) => item === value[index]) ? value : mapped) as T;
    }

    if (value === null || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) {
      return value;
    }

    let changed = false;

    const entries = Object.entries(value as Record<string, unknown>).map(([key, item]) => {
      const mapped = EmbeddedRasterVault.mapStrings<unknown>(item, map);
      changed ||= mapped !== item;

      return [key, mapped] as const;
    });

    return changed ? Object.fromEntries(entries) as T : value;
  }

  /** FNV-1a over the payload plus its length: stable, short, collision-safe enough for a session. */
  private static tokenOf(dataUri: string): string
  {
    let hash = 0x811c9dc5;

    for (let index = 0; index < dataUri.length; index += 1) {
      hash ^= dataUri.charCodeAt(index);
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }

    return `${hash.toString(36)}-${dataUri.length.toString(36)}`;
  }
}
