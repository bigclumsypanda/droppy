import type { McpOAuthInteractionPort } from "@/Application/Mcp/Interfaces/McpOAuthInteractionPort";
import type { McpOAuthSession } from "@/Application/Mcp/Interfaces/McpOAuthSession";
import type { OAuthLoopbackPort } from "@/Application/Ports/Interfaces/OAuthLoopbackPort";

/**
 * The MCP client exchanges the code through the SDK, so this class never sees tokens. A failed wait cancels the
 * session so the native listener closes its socket at once instead of waiting out its own backstop.
 */
export class NativeMcpOAuthInteraction implements McpOAuthInteractionPort
{
  private readonly port: OAuthLoopbackPort;

  constructor(port: OAuthLoopbackPort)
  {
    this.port = port;
  }

  async prepare(): Promise<McpOAuthSession>
  {
    const start = await this.port.beginOAuthCallback();
    const port = this.port;

    return {
      redirectUrl: start.redirectUrl,
      authorize: async (authorizationUrl: string): Promise<string> => {
        try {
          await port.openExternalUrl(authorizationUrl);

          return await port.awaitOAuthCallback(start.sessionId);
        } catch (error) {
          await port.cancelOAuthCallback(start.sessionId).catch(() => undefined);

          throw error;
        }
      },
    };
  }
}
