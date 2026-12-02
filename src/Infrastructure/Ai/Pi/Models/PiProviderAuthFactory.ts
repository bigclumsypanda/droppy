import type { ProviderAuth } from "@earendil-works/pi-ai";

import type { ProviderProfile } from "@/Application/Ports/Interfaces/ProviderProfile";
import { PI_KEYLESS_AUTH_SOURCE } from "@/Application/Providers/Pi/Config/PiKeylessAuthSource";
import { ProviderDestinationValidator } from "@/Application/Security/Paths/ProviderDestinationValidator";

/**
 * Only for synthesized OpenAI-compatible/local providers. A keyless endpoint without a stored key resolves an empty
 * auth object; `PiKeylessStreams` then satisfies Pi with a sentinel key that never reaches the server.
 */
export class PiProviderAuthFactory
{
  static create(profile: ProviderProfile): ProviderAuth
  {
    const keyless = PiProviderAuthFactory.allowsKeylessAuth(profile);

    return {
      apiKey: {
        name: `${profile.name} API key`,
        // A keyless server may still be given a key (llama.cpp `--api-key`, a protected proxy): a stored key wins.
        login: PiProviderAuthFactory.login(profile),
        resolve: ({ credential, signal }) => {
          signal.throwIfAborted();
          const key = credential?.type === "api_key" ? credential.key : undefined;

          if (key !== undefined && key.length > 0) {
            return Promise.resolve({ auth: { apiKey: key }, source: "stored credential" });
          }

          if (keyless) {
            return Promise.resolve({ auth: {}, source: PI_KEYLESS_AUTH_SOURCE });
          }

          return Promise.resolve(undefined);
        },
      },
    };
  }

  static allowsKeylessAuth(profile: ProviderProfile): boolean
  {
    if (profile.authMode === "none" || profile.kind === "local") {
      return true;
    }

    try {
      const host = new URL(profile.baseUrl).hostname;

      return ProviderDestinationValidator.isLoopbackProviderHost(host);
    } catch {
      return false;
    }
  }

  private static login(profile: ProviderProfile): NonNullable<ProviderAuth["apiKey"]>["login"]
  {
    return (interaction) => {
      interaction.signal.throwIfAborted();

      return interaction
        .prompt({ type: "secret", message: `Enter ${profile.name} API key` })
        .then((key) => ({ type: "api_key" as const, key }));
    };
  }
}
