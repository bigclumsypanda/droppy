/**
 * The stream is stopped at the cap (not read whole and cut after); text is decoded in the declared charset (BOM,
 * Content-Type, `<meta charset>`), UTF-8 when none.
 */
export class WebBody
{
  /** `cut` when there was more. */
  static async read(response: Response, max: number): Promise<{ readonly bytes: Uint8Array; readonly cut: boolean }>
  {
    const declared = Number(response.headers.get("content-length") ?? "0");

    if (response.body === null) {
      const bytes = new Uint8Array(await response.arrayBuffer());

      return { bytes: bytes.length > max ? bytes.slice(0, max) : bytes, cut: bytes.length > max || declared > max };
    }

    const reader = response.body.getReader();
    const parts: Uint8Array[] = [];
    let size = 0;
    let cut = false;

    for (;;) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      if (size + value.length > max) {
        parts.push(value.subarray(0, max - size));
        size = max;
        cut = true;
        await reader.cancel().catch(() => undefined);

        break;
      }

      parts.push(value);
      size += value.length;
    }

    const bytes = new Uint8Array(size);
    let at = 0;

    for (const part of parts) {
      bytes.set(part, at);
      at += part.length;
    }

    return { bytes, cut };
  }

  static text(bytes: Uint8Array, contentType: string): string
  {
    return WebBody.decoder(bytes, contentType).decode(bytes);
  }

  private static decoder(bytes: Uint8Array, contentType: string): TextDecoder
  {
    if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
      return new TextDecoder("utf-8");
    }

    if ((bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff)) {
      return new TextDecoder(bytes[0] === 0xff ? "utf-16le" : "utf-16be");
    }

    // The header first, then the page's own declaration near its start (ASCII-compatible in every charset it may name).
    const head = new TextDecoder("latin1").decode(bytes.subarray(0, 2048));
    const named = /charset\s*=\s*["']?([\w-]+)/iu.exec(contentType)?.[1] ?? /<meta[^>]+charset\s*=\s*["']?([\w-]+)/iu.exec(head)?.[1];

    try {
      return new TextDecoder(named ?? "utf-8");
    } catch {
      return new TextDecoder("utf-8");
    }
  }
}
