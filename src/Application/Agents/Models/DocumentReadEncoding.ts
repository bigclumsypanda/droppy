export class DocumentReadEncoding
{
  static utf8ByteLength(value: string): number
  {
    return new TextEncoder().encode(value).byteLength;
  }

  static encodeBase64(bytes: Uint8Array): string
  {
    // typeof-guard: safe when bundlers shim or omit Node globals (browser build).
    if (typeof Buffer !== "undefined") {
      return Buffer.from(bytes).toString("base64");
    }

    let binary = "";
    const chunk = 8192;

    for (let index = 0; index < bytes.length; index += chunk) {
      binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
    }

    return btoa(binary);
  }

  /** @throws {Error} When `value` is not base64. */
  static decodeBase64(value: string): Uint8Array
  {
    const binary = atob(value);
    const bytes = new Uint8Array(binary.length);

    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }

    return bytes;
  }
}
