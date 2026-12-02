import type { StreamFn } from "@earendil-works/pi-agent-core";
import { clampThinkingLevel, getSupportedThinkingLevels, type SimpleStreamOptions, type ThinkingBudgets } from "@earendil-works/pi-ai";

import type { PiModelRuntime } from "@/Application/Agents/Pi/Interfaces/PiModelRuntime";
import type { PiModel } from "@/Application/Agents/Pi/Types/PiModel";
import type { PiThinkingLevel } from "@/Application/Agents/Pi/Types/PiThinkingLevel";
import { PiReasoningConfigFactory } from "@/Application/Providers/Pi/Models/PiReasoningConfigFactory";
import type { PiModelRuntimeDependencies } from "../Interfaces/PiModelRuntimeDependencies";
import { PiProviderFetchFactory } from "./PiProviderFetchFactory";
import { PiRequestTrace } from "./PiRequestTrace";

/**
 * `resolveModel` re-registers the provider from the current profile, rows and credential, so an edit is picked up
 * at once. With a native transport, CORS-restricted endpoints stream through `@tauri-apps/plugin-http`.
 */
export class PiModelRuntimeFactory
{
  static create(dependencies: PiModelRuntimeDependencies): PiModelRuntime
  {
    const { models, registrar, repository, providerHttp, heardAudio } = dependencies;

    const streamFn: StreamFn = (model, context, options) => {
      const profile = registrar.profile(model.provider);
      const providerFetch = profile === undefined ? undefined : PiProviderFetchFactory.create(profile, providerHttp, "generate");
      const onPayload = options?.onPayload;

      const heard: SimpleStreamOptions = heardAudio === undefined ? { ...options } : {
        ...options,
        onPayload: async (payload, payloadModel) => {
          const replaced = await onPayload?.(payload, payloadModel);

          return heardAudio.attach(replaced ?? payload) ?? replaced;
        },
      };

      return models.streamSimple(model, context, providerFetch === undefined ? heard : { ...heard, fetch: providerFetch });
    };

    return {
      // Lets prompt-cache reuse be measured in dev builds.
      streamFn: import.meta.env.DEV ? PiRequestTrace.install(streamFn) : streamFn,
      resolveModel: async (profileId: string, modelId: string): Promise<PiModel | null> => {
        await registrar.register(profileId, modelId);

        return models.getModel(profileId, modelId) ?? null;
      },
      supportedThinkingLevels: (model: PiModel): readonly PiThinkingLevel[] => getSupportedThinkingLevels(model),
      clampThinkingLevel: (model: PiModel, level: PiThinkingLevel): PiThinkingLevel => clampThinkingLevel(model, level),
      thinkingBudgets: async (profileId: string, modelId: string): Promise<ThinkingBudgets | undefined> => {
        const stored = await repository.listModels(profileId);
        const record = stored.find((model) => model.modelId === modelId);

        return record === undefined ? undefined : PiReasoningConfigFactory.budgets(record.reasoning);
      },
    };
  }
}
