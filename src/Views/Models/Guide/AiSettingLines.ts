import { PI_KEYLESS_AUTH_SOURCE } from "@/Application/Providers/Pi/Config/PiKeylessAuthSource";
import type { PiProviderSummary } from "@/Application/Providers/Pi/Types/PiProviderSummary";

import type { SettingsFacts } from "./Interfaces/SettingsFacts";
import { SettingWords } from "./SettingWords";
import type { SettingLine } from "./Types/SettingLine";

/** AI providers and the chat's model. Names and states only: a key never comes through the registry. */
export class AiSettingLines
{
  static lines(facts: SettingsFacts): readonly SettingLine[]
  {
    return [AiSettingLines.chat(facts), AiSettingLines.reasoning(facts), AiSettingLines.defaultModel(facts), ...AiSettingLines.providers(facts.providers)];
  }

  private static chat(facts: SettingsFacts): SettingLine
  {
    const provider = facts.providers.find((candidate) => candidate.id === facts.chat.profileId);
    const model = provider?.models.find((candidate) => candidate.id === facts.chat.modelId);
    const value = provider === undefined ? facts.chat.modelId : SettingWords.t("app:guide.chatModelValue", { model: model?.name ?? facts.chat.modelId, provider: provider.name });

    return SettingWords.line("ai", SettingWords.t("app:guide.chatModel"), value.length === 0 ? SettingWords.t("app:guide.notChosen") : value);
  }

  private static reasoning(facts: SettingsFacts): SettingLine
  {
    const effort = facts.chat.reasoningEffort;
    const value = effort === null || effort === undefined ? SettingWords.t("editor:chat.reasoningAuto") : SettingWords.t(`editor:chat.reasoning${effort.charAt(0).toUpperCase()}${effort.slice(1)}`);

    return SettingWords.line("ai", SettingWords.t("editor:chat.reasoningLabel"), value);
  }

  private static defaultModel(facts: SettingsFacts): SettingLine
  {
    const provider = facts.providers.find((candidate) => candidate.isDefault);
    const model = provider?.models.find((candidate) => candidate.id === provider.selectedModelId);
    const value = provider === undefined || model === undefined ? SettingWords.t("app:guide.notChosen") : SettingWords.t("app:guide.chatModelValue", { model: model.name, provider: provider.name });

    return SettingWords.line("ai", SettingWords.t("settings:provider.defaultModel.title"), value);
  }

  private static providers(providers: readonly PiProviderSummary[]): readonly SettingLine[]
  {
    const title = SettingWords.t("app:guide.providers");

    if (providers.length === 0) {
      return [SettingWords.line("ai", title, SettingWords.t("app:guide.noProviders"))];
    }

    return providers.map((provider) => ({
      page: "ai",
      text: `${title}: ${
        SettingWords.t(provider.isDefault ? "app:guide.defaultProvider" : "app:guide.provider", {
          name: provider.name,
          kind: SettingWords.t(`settings:provider.kinds.${provider.kind}`),
          credential: AiSettingLines.credential(provider),
          count: provider.models.filter((model) => model.enabled).length,
        })
      }`,
    }));
  }

  private static credential(provider: PiProviderSummary): string
  {
    if (provider.auth.state !== "configured") {
      return SettingWords.t("settings:provider.credential.missing");
    }

    return SettingWords.t(provider.auth.source === PI_KEYLESS_AUTH_SOURCE ? "settings:provider.credential.notRequired" : "settings:provider.credential.configured");
  }
}
