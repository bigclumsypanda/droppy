import { createProvider } from "@earendil-works/pi-ai";
import type { Api, Model, Provider, ProviderAuth } from "@earendil-works/pi-ai";

import type { ProviderHttpPort } from "@/Application/Ports/Interfaces/ProviderHttpPort";
import type { ProviderProfile } from "@/Application/Ports/Interfaces/ProviderProfile";
import { EagerSubscriptionOAuthFactory } from "@/Application/Providers/Pi/Subscription/Models/EagerSubscriptionOAuthFactory";
import { PiProviderApis } from "../Config/PiProviderApis";
import { PiProviderFactories } from "../Config/PiProviderFactories";
import type { PiProviderSeed } from "../Interfaces/PiProviderSeed";
import { PiCatalogSibling } from "./PiCatalogSibling";
import { PiKeylessStreams } from "./PiKeylessStreams";
import { PiModelSynthesizer } from "./PiModelSynthesizer";
import { PiOpenCodeHeaders } from "./PiOpenCodeHeaders";
import { PiProviderAuthFactory } from "./PiProviderAuthFactory";
import { PiProviderFetchFactory } from "./PiProviderFetchFactory";

/**
 * Hosted kinds reuse Pi's own provider factory, rebound to the Droppy profile id. A custom `openai-compatible`
 * profile pointing at a known built-in host reuses that catalog limited to the discovered models; every other
 * endpoint is synthesized from the persisted seeds.
 */
export class PiProviderBuilder
{
  static async build(profile: ProviderProfile, seeds: readonly PiProviderSeed[], providerHttp?: ProviderHttpPort): Promise<Provider>
  {
    const byKind = await PiProviderFactories.forKind(profile.kind);

    if (byKind !== null) {
      return PiProviderBuilder.rebindBuiltIn(profile, byKind, seeds, providerHttp);
    }

    const byBaseUrl = await PiProviderFactories.forBaseUrl(profile.baseUrl);

    if (byBaseUrl !== null) {
      return PiProviderBuilder.rebindMatched(profile, byBaseUrl, seeds, providerHttp);
    }

    return PiProviderBuilder.buildCustom(profile, seeds);
  }

  /** Models.dev enrichment only fills gaps for ids Pi does not know. */
  static async catalogModelIds(profile: ProviderProfile): Promise<ReadonlySet<string>>
  {
    const byKind = await PiProviderFactories.forKind(profile.kind);

    if (byKind !== null) {
      return new Set(byKind.getModels().map((model) => model.id));
    }

    const byBaseUrl = await PiProviderFactories.forBaseUrl(profile.baseUrl);

    return byBaseUrl === null ? new Set() : new Set(byBaseUrl.getModels().map((model) => model.id));
  }

  private static rebindBuiltIn(profile: ProviderProfile, base: Provider, seeds: readonly PiProviderSeed[], providerHttp: ProviderHttpPort | undefined): Provider
  {
    const api = PiProviderApis.apiName(profile.kind);
    const models = base.getModels().map((model) => PiProviderBuilder.rebindModel(profile, model));
    PiProviderBuilder.appendMissing(profile, models, seeds, api);

    return {
      ...base,
      id: profile.id,
      name: profile.name,
      baseUrl: profile.baseUrl,
      auth: PiProviderBuilder.subscriptionAuth(profile, base.id, base.auth, providerHttp),
      getModels: () => models,
    };
  }

  /**
   * With discovered models the catalog is restricted to those ids (unknown ones are synthesized); without, the full
   * catalog is exposed.
   */
  private static rebindMatched(profile: ProviderProfile, base: Provider, seeds: readonly PiProviderSeed[], providerHttp: ProviderHttpPort | undefined): Provider
  {
    const api = PiProviderApis.apiName(profile.kind);
    const catalog = base.getModels();

    // Catalogue models keep their own address on the profile's host: one provider serves several API families under
    // different bases (OpenCode Go at `/inference/go/anthropic` and `/inference/go/openai/v1`), and the profile's single
    // address would double or drop a path segment.
    const models = seeds.length === 0 ? catalog.map((model) => PiProviderBuilder.rebindProvider(profile, model)) : seeds.map((seed) => {
      const matched = catalog.find((model) => model.id === seed.modelId);

      return matched === undefined ? PiModelSynthesizer.synthesize(profile, seed, api) : PiProviderBuilder.rebindProvider(profile, matched);
    });

    const provider: Provider = {
      ...base,
      id: profile.id,
      name: profile.name,
      baseUrl: profile.baseUrl,
      auth: PiProviderBuilder.subscriptionAuth(profile, base.id, base.auth, providerHttp),
      getModels: () => models,
    };

    const sessionHeader = PiProviderFactories.sessionHeader(profile.baseUrl);

    return sessionHeader === undefined ? provider : PiOpenCodeHeaders.wrap(provider, sessionHeader);
  }

  private static buildCustom(profile: ProviderProfile, seeds: readonly PiProviderSeed[]): Provider
  {
    const api = PiProviderApis.apiName(profile.kind);
    const streams = PiProviderApis.streams(profile.kind);

    return createProvider({
      id: profile.id,
      name: profile.name,
      baseUrl: profile.baseUrl,
      auth: PiProviderAuthFactory.create(profile),
      models: seeds.map((seed) => PiModelSynthesizer.synthesize(profile, seed, api)),
      api: PiProviderAuthFactory.allowsKeylessAuth(profile) ? PiKeylessStreams.wrap(streams) : streams,
    });
  }

  /**
   * Replaces Pi's lazy subscription OAuth with the eager browser-safe one. An upstream sign-in Droppy cannot run
   * (OpenAI API's ChatGPT login, which the ChatGPT subscription profile covers) is left out.
   */
  private static subscriptionAuth(profile: ProviderProfile, baseId: string, baseAuth: ProviderAuth, providerHttp: ProviderHttpPort | undefined): ProviderAuth
  {
    if (baseAuth.oauth === undefined) {
      return baseAuth;
    }

    // Registration must never fail here, so a rejected policy falls back instead of throwing: the token endpoint is a
    // fixed first-party constant, never a user-controlled destination.
    const fetchImpl = PiProviderFetchFactory.create(profile, providerHttp, "oauth-login") ?? globalThis.fetch;
    const eager = EagerSubscriptionOAuthFactory.forProvider(profile.kind, baseId, fetchImpl);

    if (eager === undefined) {
      return baseAuth.apiKey === undefined ? {} : { apiKey: baseAuth.apiKey };
    }

    return { ...baseAuth, oauth: eager };
  }

  /** Called like its newest catalogued sibling, with the limits stored for it. */
  private static appendMissing(profile: ProviderProfile, models: Model<Api>[], seeds: readonly PiProviderSeed[], api: Api): void
  {
    const catalog = [...models];

    for (const seed of seeds) {
      if (models.some((model) => model.id === seed.modelId)) {
        continue;
      }

      const sibling = PiCatalogSibling.of(catalog, seed.modelId);

      models.push(sibling === undefined ? PiModelSynthesizer.synthesize(profile, seed, api) : PiModelSynthesizer.inherit(profile, seed, sibling));
    }
  }

  private static rebindModel(profile: ProviderProfile, model: Model<Api>): Model<Api>
  {
    return {
      ...model,
      provider: profile.id,
      baseUrl: profile.baseUrl,
    };
  }

  private static rebindProvider(profile: ProviderProfile, model: Model<Api>): Model<Api>
  {
    return PiProviderBuilder.sameOrigin(model.baseUrl, profile.baseUrl) ? { ...model, provider: profile.id } : PiProviderBuilder.rebindModel(profile, model);
  }

  /** The destination policy allows the profile's own origin only. */
  private static sameOrigin(left: string, right: string): boolean
  {
    try {
      return new URL(left).origin === new URL(right).origin;
    } catch {
      return false;
    }
  }
}
