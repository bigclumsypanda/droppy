import type { ChatModelCatalog } from "@/Application/Chat/Interfaces/ChatModelCatalog";
import type { ResolvedChatModel } from "@/Application/Chat/Interfaces/ResolvedChatModel";
import type { ProviderModelRecord } from "@/Application/Persistence/Interfaces/ProviderModelRecord";

import type { PiThinkingLevel } from "../../Pi/Types/PiThinkingLevel";
import { ACP_PROFILE_PREFIX } from "../Config/AcpAgentConfig";
import type { AcpAgentHost } from "./AcpAgentHost";

export class AcpChatModelCatalog implements ChatModelCatalog
{
  /** Until the agent says: Claude's usual window. */
  private static readonly WINDOW = 200_000;
  private static readonly WAIT_MS = 30_000;
  private static readonly LEVELS: ReadonlySet<string> = new Set<PiThinkingLevel>(["minimal", "low", "medium", "high", "xhigh", "max"]);
  private readonly host: AcpAgentHost;

  constructor(host: AcpAgentHost)
  {
    this.host = host;
  }

  /** While the agent starts, waits for its models (at most `WAIT_MS`), so the composer does not flash "no model". */
  async list(): Promise<readonly ResolvedChatModel[]>
  {
    await this.told();

    return this.models();
  }

  subscribe(listener: () => void): () => void
  {
    return this.host.subscribe(listener);
  }

  private told(): Promise<void>
  {
    const known = (): boolean => this.host.choices().get("model") !== null || this.host.state() === "off" || this.host.state() === "failed";

    if (known()) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      const done = (): void => {
        clearTimeout(timer);
        unsubscribe();
        resolve();
      };

      const timer = setTimeout(done, AcpChatModelCatalog.WAIT_MS);

      const unsubscribe = this.host.subscribe(() => {
        if (known()) {
          done();
        }
      });
    });
  }

  private models(): readonly ResolvedChatModel[]
  {
    const choices = this.host.choices();
    const profileId = `${ACP_PROFILE_PREFIX}${this.host.agent.id}`;
    const levels = (choices.get("effort")?.options ?? []).map((option) => option.value).filter((value): value is PiThinkingLevel => AcpChatModelCatalog.LEVELS.has(value));
    const window = this.host.contextWindow() ?? AcpChatModelCatalog.WINDOW;
    const options = choices.get("model")?.options ?? [];
    const wanted = this.host.agent.model;
    const preferred = wanted === null ? options[0] : (options.find((option) => wanted.test(option.value)) ?? options.find((option) => wanted.test(option.name)) ?? options[0]);

    return options.map((option) => ({
      profileId,
      profileName: this.host.title,
      modelId: option.value,
      displayName: option.name,
      record: AcpChatModelCatalog.record(profileId, option.value, option.name, window, levels),
      thinkingLevels: levels,
      isDefault: option === preferred,
    }));
  }

  private static record(profileId: string, modelId: string, name: string, window: number, levels: readonly PiThinkingLevel[]): ProviderModelRecord
  {
    return {
      id: `${profileId}:${modelId}`,
      profileId,
      modelId,
      rawId: modelId,
      displayName: name,
      contextWindow: window,
      isDefault: false,
      createdAt: "",
      source: "manual",
      discoveryStatus: "current",
      owner: null,
      metadata: {},
      capabilities: { supportsToolCalling: "yes", supportsImageInput: "yes", contextWindowTokens: window, maxOutputTokens: null, notes: [] },
      capabilitySource: "provider",
      reasoning: { mode: levels.length > 0 ? "effort" : "none", budgetField: null, levels, budgets: null, source: "detected" },
      discoveredAt: null,
      lastSeenAt: null,
    };
  }
}
