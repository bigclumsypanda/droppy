/**
 * Arguments still being generated may stop anywhere, even inside an escape; only the written part is returned, so it
 * only grows.
 */
export class PartialToolText
{
  /** `{}` while they do not read as one yet. */
  static args(json: string | undefined): Readonly<Record<string, unknown>>
  {
    try {
      const parsed: unknown = JSON.parse(json ?? "{}");

      return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
    } catch {
      return {};
    }
  }

  static field(json: string | undefined, name: string): string
  {
    if (json === undefined) {
      return "";
    }

    try {
      const parsed: unknown = JSON.parse(json);

      if (typeof parsed === "object" && parsed !== null) {
        const value = (parsed as Record<string, unknown>)[name];

        return typeof value === "string" ? value : "";
      }
    } catch {
      // Still being written: read the string by hand below.
    }

    const key = new RegExp(`"${name}"\\s*:\\s*"`, "u").exec(json);

    return key === null ? "" : PartialToolText.unescape(json.slice(key.index + key[0].length));
  }

  /** Up to its closing quote or the end of the text. */
  private static unescape(body: string): string
  {
    let out = "";

    for (let index = 0; index < body.length; index += 1) {
      const char = body[index]!;

      if (char === '"') {
        return out;
      }

      if (char !== "\\") {
        out += char;
        continue;
      }

      const next = body[index + 1];

      if (next === undefined) {
        return out;
      }

      if (next === "u") {
        const hex = body.slice(index + 2, index + 6);

        if (!/^[0-9a-fA-F]{4}$/u.test(hex)) {
          return out;
        }

        out += String.fromCharCode(Number.parseInt(hex, 16));
        index += 5;
        continue;
      }

      out += ({ n: "\n", t: "\t", r: "", b: "", f: "" } as Readonly<Record<string, string>>)[next] ?? next;
      index += 1;
    }

    return out;
  }
}
