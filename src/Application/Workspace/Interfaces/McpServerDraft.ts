export interface McpServerDraft
{
  readonly name: string;
  /** `http`: streamable HTTP, `sse`: the older transport. */
  readonly kind: "command" | "http" | "sse";
  readonly command: string;
  readonly args: string;
  /** `KEY=value` lines. */
  readonly env: string;
  readonly url: string;
  /** `Name: value` lines. */
  readonly headers: string;
  readonly disabled: boolean;
}
