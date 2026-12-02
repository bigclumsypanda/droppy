/** Rejected tools are surfaced as diagnostics, never silently dropped or weakened. */
export type McpToolIssueCode = "tool-name-invalid" | "tool-name-collision" | "schema-unsupported" | "tool-limit-exceeded";
