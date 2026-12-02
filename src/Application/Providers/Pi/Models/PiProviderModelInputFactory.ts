import type { ProviderModelInput } from "@/Application/Persistence/Interfaces/ProviderModelInput";
import type { ProviderModelRecord } from "@/Application/Persistence/Interfaces/ProviderModelRecord";
import type { ProviderCapabilityProfile } from "@/Application/Ports/Interfaces/ProviderCapabilityProfile";
import type { ModelsDevModelMetadata } from "@/Application/Providers/Pi/Types/ModelsDevModelMetadata";
import type { ProviderModelReasoning } from "@/Application/Providers/Pi/Types/ProviderModelReasoning";
import type { PiDiscoveredModelInput } from "../Types/PiDiscoveredModelInput";
import type { PiManualModelInput } from "../Types/PiManualModelInput";
import type { PiModelSettingsInput } from "../Types/PiModelSettingsInput";
import { PiReasoningConfigFactory } from "./PiReasoningConfigFactory";

/**
 * Pi catalogs include tool calling for every listed model, so it is recorded as `yes`; unknown metadata stays `unknown`
 * instead of forcing a manual verification step.
 */
export class PiProviderModelInputFactory
{
  static manual(input: PiManualModelInput): ProviderModelInput
  {
    const capabilities = PiProviderModelInputFactory.capabilities(input.imageInput, input.contextWindow, input.maxTokens);

    return {
      id: `${input.profileId}:${input.modelId}`,
      profileId: input.profileId,
      modelId: input.modelId,
      isDefault: input.isDefault,
      createdAt: input.at,
      source: "manual",
      discoveryStatus: "current",
      contextWindow: input.contextWindow,
      capabilities,
      automaticCapabilities: capabilities,
      capabilitySource: "user",
    };
  }

  /**
   * Keeps an existing row's capabilities, metadata, limits, default flag and creation time, so a user-edited model
   * survives rediscovery.
   */
  static discovered(input: PiDiscoveredModelInput): ProviderModelInput
  {
    const existing = input.existing;
    const enrichment = input.enrichment;
    const userConfigured = existing?.capabilitySource === "user";
    const contextWindow = userConfigured ? existing.contextWindow : input.contextWindow ?? enrichment?.contextWindow ?? existing?.contextWindow ?? null;
    const maxOutputTokens = userConfigured ? existing.capabilities.maxOutputTokens : input.maxOutputTokens ?? enrichment?.maxOutputTokens ?? existing?.capabilities.maxOutputTokens ?? null;

    const capabilities = PiProviderModelInputFactory.capabilities(
      PiProviderModelInputFactory.imageInput(existing?.capabilities.supportsImageInput, enrichment),
      contextWindow,
      maxOutputTokens,
      existing?.capabilities.supportsToolCalling ?? "yes",
      existing?.capabilities.notes ?? [],
    );

    return {
      id: `${input.profileId}:${input.modelId}`,
      profileId: input.profileId,
      modelId: input.modelId,
      isDefault: input.isDefault,
      createdAt: existing?.createdAt ?? input.at,
      source: "discovered",
      discoveryStatus: "current",
      displayName: input.displayName ?? enrichment?.name ?? existing?.displayName ?? null,
      contextWindow,
      capabilities,
      automaticCapabilities: capabilities,
      capabilitySource: userConfigured ? "user" : "provider",
      metadata: existing?.metadata ?? {},
      reasoning: PiProviderModelInputFactory.discoveredReasoning(existing, PiProviderModelInputFactory.enrichmentReasoning(input.detected, enrichment)),
      discoveredAt: existing?.discoveredAt ?? input.at,
      lastSeenAt: input.at,
    };
  }

  /**
   * A hosted model added by hand before the bundled catalogue lists it, filled from models.dev, so a model released today
   * needs no app update.
   */
  static catalogued(existing: ProviderModelRecord, enrichment: ModelsDevModelMetadata): ProviderModelInput
  {
    const contextWindow = enrichment.contextWindow ?? existing.contextWindow;

    const capabilities = PiProviderModelInputFactory.capabilities(
      enrichment.imageInput,
      contextWindow,
      enrichment.maxOutputTokens ?? existing.capabilities.maxOutputTokens,
      existing.capabilities.supportsToolCalling,
      existing.capabilities.notes,
    );

    return {
      ...existing,
      displayName: existing.displayName ?? enrichment.name,
      contextWindow,
      capabilities,
      automaticCapabilities: capabilities,
      capabilitySource: "provider",
      reasoning: PiProviderModelInputFactory.enrichmentReasoning(null, enrichment) ?? existing.reasoning,
    };
  }

  static settings(input: PiModelSettingsInput): ProviderModelInput
  {
    const existing = input.existing;

    const capabilities = PiProviderModelInputFactory.capabilities(
      existing?.capabilities.supportsImageInput ?? null,
      input.settings.contextWindow,
      input.settings.maxOutputTokens,
      existing?.capabilities.supportsToolCalling ?? "yes",
      existing?.capabilities.notes ?? [],
    );

    return {
      id: `${input.profileId}:${input.modelId}`,
      profileId: input.profileId,
      modelId: input.modelId,
      isDefault: existing?.isDefault ?? false,
      createdAt: existing?.createdAt ?? input.at,
      source: existing?.source ?? "manual",
      discoveryStatus: existing?.discoveryStatus ?? "current",
      contextWindow: input.settings.contextWindow,
      capabilities,
      automaticCapabilities: capabilities,
      capabilitySource: "user",
      metadata: existing?.metadata ?? {},
      reasoning: PiReasoningConfigFactory.user(input.settings.reasoning),
      discoveredAt: existing?.discoveredAt ?? null,
      lastSeenAt: existing?.lastSeenAt ?? null,
    };
  }

  /** A detected capability seeds only models the user has not configured. */
  private static discoveredReasoning(existing: ProviderModelRecord | undefined, detected: ProviderModelReasoning | null): ProviderModelReasoning | undefined
  {
    if (existing?.reasoning.source === "user") {
      return existing.reasoning;
    }

    return detected ?? existing?.reasoning;
  }

  /**
   * models.dev only fills gaps: an endpoint or backend detection wins (a local llama.cpp, vLLM or SGLang server keeps its
   * token budget), and an explicit `reasoning: false` still overrides a stale detected capability.
   */
  private static enrichmentReasoning(detected: ProviderModelReasoning | null, enrichment: ModelsDevModelMetadata | null): ProviderModelReasoning | null
  {
    if (detected !== null) {
      return detected;
    }

    if (enrichment === null) {
      return null;
    }

    const config = enrichment.reasoning ? PiReasoningConfigFactory.effort(enrichment.reasoningLevels ?? undefined) : PiReasoningConfigFactory.none();

    return PiReasoningConfigFactory.detected(config);
  }

  /** A known or endpoint-reported capability wins over the catalog hint. */
  private static imageInput(existing: ProviderCapabilityProfile["supportsImageInput"] | undefined, enrichment: ModelsDevModelMetadata | null): boolean | null
  {
    if (existing === "yes" || existing === true) {
      return true;
    }

    if (existing === "no" || existing === false) {
      return false;
    }

    return enrichment?.imageInput ?? null;
  }

  private static capabilities(
    imageInput: ProviderCapabilityProfile["supportsImageInput"],
    contextWindow: number | null,
    maxOutputTokens: number | null,
    toolCalling: ProviderCapabilityProfile["supportsToolCalling"] = "yes",
    notes: readonly string[] = [],
  ): ProviderCapabilityProfile
  {
    return {
      supportsToolCalling: toolCalling,
      supportsImageInput: PiProviderModelInputFactory.triState(imageInput),
      contextWindowTokens: contextWindow,
      maxOutputTokens,
      notes,
    };
  }

  private static triState(value: ProviderCapabilityProfile["supportsImageInput"]): "yes" | "no" | "unknown"
  {
    if (value === null) {
      return "unknown";
    }

    if (value === true) {
      return "yes";
    }

    if (value === false) {
      return "no";
    }

    return value;
  }
}
