/**
 * The request that met it may not open a browser (a forwarded call, an automatic reconnection). Retrying cannot help:
 * the user signs in on the MCP servers page or from a sign-in block on the whiteboard.
 */
export class McpSignInRequiredError extends Error
{
  constructor()
  {
    super("This MCP server needs you to sign in again; Droppy does not start a sign-in on its own. Sign in to it on the MCP servers page.");
    this.name = "McpSignInRequiredError";
  }
}
