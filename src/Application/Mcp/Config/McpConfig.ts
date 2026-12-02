import { PROJECT_LIMITS } from "@/Domain/Project/Config/ProjectLimits";

/** Bounds that keep a hostile or misbehaving remote server inside a predictable budget. */

export const MCP_CLIENT_NAME = "droppy";

export const MCP_CLIENT_VERSION = "1.0.0";

export const MCP_TOOL_NAME_PREFIX = "mcp_";

export const MCP_TOOL_NAME_PATTERN = /^mcp_[A-Za-z0-9_-]+$/;

export const MCP_DEFAULT_TIMEOUT_MS = 30_000;

export const MCP_MIN_TIMEOUT_MS = 1_000;

export const MCP_MAX_TIMEOUT_MS = 300_000;

export const MCP_MAX_SERVERS_PER_PROJECT = PROJECT_LIMITS.maxMcpServersPerProject;

export const MCP_MAX_TOOLS_PER_SERVER = 128;

/** Most model providers cap function/tool names at 64 characters. */
export const MCP_MAX_TOOL_NAME_LENGTH = 64;

/** Upper bound for the text of one converted tool result (pictures are not bounded). */
export const MCP_MAX_RESULT_BYTES = 131_072;

/** Room within that text set aside for naming the files a result kept (and why others were not kept). */
export const MCP_KEPT_NOTE_MAX_BYTES = 8_192;

/** How deep a result's structured content is searched for the file names of its pictures. */
export const MCP_STRUCTURED_NAME_DEPTH = 4;

/** Longest server-given string (a URI, a type) a diagnostic quotes. */
export const MCP_DIAGNOSTIC_MAX_CHARS = 160;

export const MCP_TRUNCATION_MARKER = "\n[result truncated]";

export const MCP_MAX_SCHEMA_BYTES = 65_536;

export const MCP_MAX_SCHEMA_DEPTH = 12;

export const MCP_MAX_SCHEMA_PROPERTIES = 256;

/** Picture types every model provider takes; pictures in another format are converted to PNG first (`McpModelPictures`). */
export const MCP_IMAGE_MIME_TYPES: ReadonlySet<string> = new Set([
  "image/png",
  "image/jpeg",
]);

export const BEARER_PATTERN = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;

export const TOKEN_QUERY_PATTERN = /([?&](?:access_token|token|api_key|apikey|key)=)[^&\s]+/gi;

/** Below this length a "known secret" is too likely to be an incidental substring to redact blindly. */
export const MIN_KNOWN_SECRET_LENGTH = 8;

/**
 * Keywords Pi's JSON-Schema-compatible validator cannot enforce. A schema that
 * uses them is rejected with a diagnostic instead of being silently weakened,
 * so the model never sees a tool whose inputs are only partly validated.
 */
export const UNSUPPORTED_KEYWORDS: ReadonlySet<string> = new Set([
  "$ref",
  "$dynamicRef",
  "$recursiveRef",
  "$defs",
  "definitions",
  "patternProperties",
  "dependentSchemas",
  "dependentRequired",
  "propertyNames",
  "unevaluatedProperties",
  "unevaluatedItems",
  "if",
  "then",
  "else",
  "not",
  "contains",
  "prefixItems",
]);

export const JSON_TYPES: ReadonlySet<string> = new Set(["object", "array", "string", "number", "integer", "boolean", "null"]);

/**
 * Automatic reconnection of a project server that dropped or could not be
 * reached: the pause grows from `initialDelayMs` by `growFactor` up to
 * `maxDelayMs`, and starts over once a connection stayed up `stableAfterMs`.
 * A new agent turn waits at most `turnWaitMs` for a due attempt.
 */
export const MCP_RECONNECT = {
  initialDelayMs: 1_000,
  growFactor: 2,
  maxDelayMs: 30_000,
  stableAfterMs: 30_000,
  turnWaitMs: 3_000,
} as const;
