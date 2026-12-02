/**
 * MCP secrets share the Stronghold vault with provider credentials; the prefix makes collisions with profile ids
 * impossible.
 */
export class McpSecretKey
{
  static for(reference: string): string
  {
    return `mcp:${reference}`;
  }
}
