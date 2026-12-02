import { BinaryPayload } from "./BinaryPayload";

/** A number array would be several times larger than base64; a face's bytes are session-cached, so each is encoded once. */
export class FontPayloadEncoder
{
  private static readonly encoded = new WeakMap<Uint8Array, string>();

  static encode(fonts: readonly Uint8Array[]): string[]
  {
    return fonts.map((font) => FontPayloadEncoder.encodeOne(font));
  }

  private static encodeOne(font: Uint8Array): string
  {
    const cached = FontPayloadEncoder.encoded.get(font);

    if (cached !== undefined) {
      return cached;
    }

    const payload = BinaryPayload.toBase64(font);
    FontPayloadEncoder.encoded.set(font, payload);

    return payload;
  }
}
