import type { McpServices } from "@/Application/Mcp/Interfaces/McpServices";
import { RemoteMcpManager } from "@/Application/Mcp/Models/RemoteMcpManager";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import { NativeRuntimeDetector } from "@/Composition/NativeRuntimeDetector";
import { McpNativeFetch } from "@/Infrastructure/Mcp/Models/McpNativeFetch";
import { NativeMcpOAuthInteraction } from "@/Infrastructure/Mcp/Models/NativeMcpOAuthInteraction";
import { ProviderCredentialMcpSecretStore } from "@/Infrastructure/Mcp/Models/ProviderCredentialMcpSecretStore";
import { SdkMcpClientFactory } from "@/Infrastructure/Mcp/Models/SdkMcpClientFactory";

/** Only this layer may pair the browser SDK client factory with the native secure-store adapter and OAuth host. */
export class McpRuntimeFactory
{
  static create(bridge: NativeBridge): McpServices
  {
    const secretStore = new ProviderCredentialMcpSecretStore(bridge);

    const clientFactory = new SdkMcpClientFactory({
      // In the desktop window MCP servers are reached natively, so their CORS settings do not matter.
      ...(NativeRuntimeDetector.isTauriWebview() ? { fetch: McpNativeFetch.create(bridge) } : {}),
      local: bridge,
      oauth: {
        interaction: new NativeMcpOAuthInteraction(bridge),
        secretStore,
      },
    });

    return {
      clientFactory,
      secretStore,
      runtime: new RemoteMcpManager({ clientFactory, secretStore }),
    };
  }
}
