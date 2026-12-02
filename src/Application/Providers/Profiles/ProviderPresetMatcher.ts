import type { ProviderKind } from "@/Application/Ports/Types/ProviderKind";
import { ProviderDestinationValidator } from "@/Application/Security/Paths/ProviderDestinationValidator";

import { PROVIDER_PRESETS, SERVER_PROVIDER_PRESET } from "../Config/ProviderPresetsConfig";
import type { ProviderPreset } from "../Interfaces/ProviderPreset";

/**
 * A hosted kind is its provider; a compatible or local profile is the provider whose address it points at (the most
 * specific path first); anything else is the user's own server.
 */
export class ProviderPresetMatcher
{
  static forProfile(kind: ProviderKind, baseUrl: string): ProviderPreset
  {
    if (kind !== "openai-compatible" && kind !== "local") {
      return PROVIDER_PRESETS.find((preset) => preset.kind === kind) ?? SERVER_PROVIDER_PRESET;
    }

    return ProviderPresetMatcher.byAddress(baseUrl) ?? SERVER_PROVIDER_PRESET;
  }

  /** A server on this computer is `local` (no key, plain HTTP allowed), any other `openai-compatible`. */
  static serverKind(baseUrl: string): ProviderKind
  {
    try {
      return ProviderDestinationValidator.isLoopbackProviderHost(new URL(baseUrl.trim()).hostname) ? "local" : "openai-compatible";
    } catch {
      return "openai-compatible";
    }
  }

  private static byAddress(baseUrl: string): ProviderPreset | undefined
  {
    let url: URL;

    try {
      url = new URL(baseUrl);
    } catch {
      return undefined;
    }

    let best: { readonly preset: ProviderPreset; readonly length: number } | undefined;

    for (const preset of PROVIDER_PRESETS) {
      for (const host of preset.hosts ?? []) {
        if (host.host === url.hostname && url.pathname.startsWith(host.path) && (best === undefined || host.path.length > best.length)) {
          best = { preset, length: host.path.length };
        }
      }
    }

    return best?.preset;
  }
}
