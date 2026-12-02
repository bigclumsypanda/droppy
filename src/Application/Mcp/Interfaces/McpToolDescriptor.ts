export interface McpToolDescriptor
{
  readonly name: string;
  readonly description: string;
  readonly inputSchema: Readonly<Record<string, unknown>>;
  /** `null` when the server did not declare `readOnlyHint`. */
  readonly readOnly: boolean | null;
}
