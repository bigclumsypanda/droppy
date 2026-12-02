/**
 * Pictures from Droppy in project server tool arguments: the agent writes a
 * reference where a picture goes, Droppy sends the picture's data instead.
 */
export const MCP_IMAGE_REFERENCE = Object.freeze({
  prefix: "droppy-image:",
  encodings: ["data-uri", "base64", "mime"] as const,
  /** Where Pi's validation message starts listing the arguments it received (which would hold the pictures). */
  validationArgumentsMarker: "\n\nReceived arguments:",
  dataUriPattern: /data:[\w.+/-]*;base64,[A-Za-z0-9+/=]*/gu,
  base64RunPattern: /[A-Za-z0-9+/=]{48,}/gu,
});

/**
 * How a tool's schema tells a field that takes a picture: by name (minus
 * names that only describe one) or by a description naming a picture together
 * with how it is passed. Explicit markers (`x-mcp-file`, `contentEncoding`,
 * `format`) always count.
 */
export const MCP_IMAGE_FIELD_HINTS = Object.freeze({
  pictureName: /image|img|photo|picture|mask|reference|sketch/iu,
  notPictureName: /size|count|num|format|prompt|width|height|quality|style|ratio|seed|step|strength|type|_id$|^id$|model|guidance|scale/iu,
  pictureWords: /\b(image|picture|photo|mask)s?\b/iu,
  transferWords: /base64|data:|data ur[il]|\burl\b|upload/iu,
  base64Words: /base64/iu,
  dataUriWords: /data:|data ur[il]/iu,
  base64Name: /base64|b64/iu,
  mimeName: /mime|media_?type|content_?type/iu,
});

/** The size an SVG file is rendered at for a server: its own, small ones drawn up to 1024px on the long side, at most 4096px. */
export const MCP_SVG_PICTURE_SIZE = Object.freeze({ minLongestSide: 1024, maxLongestSide: 4096 });

/** What a picture field keeps in the advertised schema: what it is, never a rule a reference could break. */
export const MCP_REFERENCE_SAFE_KEYWORDS: ReadonlySet<string> = new Set(["type", "description", "title", "examples", "x-mcp-file"]);

/** What an array of pictures keeps besides: how many it takes. */
export const MCP_REFERENCE_ARRAY_KEYWORDS: ReadonlySet<string> = new Set(["minItems", "maxItems"]);

export const MCP_SCHEMA_COMBINATORS = ["anyOf", "oneOf", "allOf"] as const;
