import { MCP_IMAGE_REFERENCE } from "../Config/McpImageConfig";
import type { McpImageReference } from "../Interfaces/McpImageReference";
import type { McpImageEncoding } from "../Types/McpImageEncoding";

/**
 * Reads `droppy-image:` references: `file/<fileId>`, optionally
 * `?as=data-uri|base64|mime`.
 */
export class McpImageReferences
{
  static isReference(value: string): boolean
  {
    return value.startsWith(MCP_IMAGE_REFERENCE.prefix);
  }

  /** @throws {Error} When a value starting with the prefix is not a valid reference (the model gets the reason). */
  static parse(value: string): McpImageReference
  {
    const [path = "", query = ""] = value.slice(MCP_IMAGE_REFERENCE.prefix.length).split("?", 2);
    const encoding = McpImageReferences.encoding(value, query);
    const [kind, fileId, ...rest] = path.split("/").map((part) => decodeURIComponent(part.trim()));

    if (kind === "file" && fileId !== undefined && fileId.length > 0 && rest.length === 0) {
      return { origin: { kind: "file", fileId }, encoding };
    }

    throw new Error(`${value} is not a Droppy picture reference; use droppy-image:file/<fileId>, optionally with ?as=data-uri|base64|mime`);
  }

  private static encoding(value: string, query: string): McpImageEncoding | null
  {
    if (query.length === 0) {
      return null;
    }

    const as = new URLSearchParams(query).get("as");
    const known = MCP_IMAGE_REFERENCE.encodings.find((encoding) => encoding === as);

    if (known === undefined) {
      throw new Error(`${value}: as must be one of ${MCP_IMAGE_REFERENCE.encodings.join(", ")}`);
    }

    return known;
  }
}
