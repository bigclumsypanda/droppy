import type { ProviderRepository } from "@/Application/Persistence/Interfaces/ProviderRepository";
import type { ModelCatalogPort } from "@/Application/Ports/Interfaces/ModelCatalogPort";
import type { OAuthLoopbackPort } from "@/Application/Ports/Interfaces/OAuthLoopbackPort";
import type { ProviderCredentialStorePort } from "@/Application/Ports/Interfaces/ProviderCredentialStorePort";
import type { ProviderHttpPort } from "@/Application/Ports/Interfaces/ProviderHttpPort";
import type { PiAuthHelperPort } from "@/Application/Providers/Pi/Interfaces/PiAuthHelperPort";
import type { PiModelVisibilityStorage } from "@/Application/Providers/Pi/Interfaces/PiModelVisibilityStorage";

export interface PiRuntimeDependencies
{
  readonly repository: ProviderRepository;
  readonly credentialPort: ProviderCredentialStorePort;
  /**
   * Present in the Tauri shell so CORS-restricted OpenAI-compatible endpoints are reachable; absent in a plain
   * browser/test, where `globalThis.fetch` is used.
   */
  readonly providerHttp?: ProviderHttpPort;
  /** Tauri shell only: in a plain browser/test the webview CSP blocks the request, so enrichment is skipped. */
  readonly modelCatalog?: ModelCatalogPort;
  /** For Node-only provider OAuth; absent in the browser runtime. */
  readonly helper?: PiAuthHelperPort | null;
  /**
   * Without an explicit helper (neither a port nor `null`) the runtime builds the renderer-side subscription helper
   * from it; the mock bridge provides it too, so the manual-code fallback works in a plain browser. `helper: null`
   * keeps the `oauth-requires-auth-helper` path even with a loopback port (tests, restricted builds).
   */
  readonly loopback?: OAuthLoopbackPort;
  readonly now?: () => string;
  /** In-memory when absent. */
  readonly modelVisibilityStorage?: PiModelVisibilityStorage;
}
