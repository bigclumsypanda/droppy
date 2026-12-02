import { describe, expect, it } from "vitest";

import type { PiThinkingLevel } from "@/Application/Agents/Pi/Types/PiThinkingLevel";
import type { ResolvedChatModel } from "@/Application/Chat/Interfaces/ResolvedChatModel";
import type { ReasoningEffort } from "@/Application/Chat/Types/ReasoningEffort";
import type { ProviderModelRecord } from "@/Application/Persistence/Interfaces/ProviderModelRecord";
import { PiReasoningConfigFactory } from "@/Application/Providers/Pi/Models/PiReasoningConfigFactory";
import type { ModelOption } from "@/Views/Components/Vendor/AssistantUi/model-selector";
import { DocumentChatModelOptionsMapper } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatModelOptionsMapper";

function record(): ProviderModelRecord
{
  return {
    id: "profile-local:llama3.1",
    profileId: "profile-local",
    modelId: "llama3.1",
    rawId: "llama3.1",
    displayName: "llama3.1",
    contextWindow: null,
    isDefault: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    source: "manual",
    discoveryStatus: "current",
    owner: null,
    metadata: {},
    capabilities: {
      supportsToolCalling: "yes",
      supportsImageInput: "unknown",
      contextWindowTokens: null,
      maxOutputTokens: null,
      notes: [],
    },
    capabilitySource: "user",
    reasoning: PiReasoningConfigFactory.none(),
    discoveredAt: null,
    lastSeenAt: null,
  };
}

function resolved(thinkingLevels: readonly PiThinkingLevel[]): ResolvedChatModel
{
  return {
    profileId: "profile-local",
    profileName: "Local",
    modelId: "llama3.1",
    displayName: "llama3.1",
    record: record(),
    thinkingLevels,
  };
}

function labels(effort: ReasoningEffort): string
{
  return effort;
}

function effortIds(option: ModelOption | undefined): readonly string[]
{
  const efforts = option?.efforts;

  return typeof efforts === "object" && efforts !== null ? efforts.map((effort) => effort.id) : [];
}

describe("DocumentChatModelOptionsMapper reasoning efforts", () => {
  it("offers no effort control for a non-reasoning model", () => {
    const [option] = DocumentChatModelOptionsMapper.toOptions([resolved(["off"])], labels);

    expect(option?.efforts).toBeUndefined();
  });

  it("maps Pi's off level to the Droppy none effort", () => {
    const [option] = DocumentChatModelOptionsMapper.toOptions([resolved(["off", "minimal", "low", "medium", "high"])], labels);

    expect(effortIds(option)).toEqual(["none", "minimal", "low", "medium", "high"]);
  });
});

describe("DocumentChatModelOptionsMapper local path display", () => {
  function localModel(displayName: string): ResolvedChatModel
  {
    return { ...resolved(["off"]), modelId: displayName, displayName };
  }

  function optionName(displayName: string): string | undefined
  {
    const [option] = DocumentChatModelOptionsMapper.toOptions([localModel(displayName)], labels);

    return option?.name;
  }

  it("shows only the file name for a deep local model path", () => {
    expect(optionName("/home/danteif/Documents/llm/models/ornith-35b/Ornith-1.5-35B-Q4_K_M.gguf")).toBe("Ornith-1.5-35B-Q4_K_M.gguf");
  });

  it("shows only the file name for a deep Windows model path", () => {
    expect(optionName("C:\\models\\llm\\ornith-35b\\Ornith-1.5-35B-Q4_K_M.gguf")).toBe("Ornith-1.5-35B-Q4_K_M.gguf");
  });

  it("keeps names with at most two separators untouched", () => {
    expect(optionName("org/sub/model")).toBe("org/sub/model");
  });

  it("falls back to the full name for a trailing separator", () => {
    expect(optionName("/home/danteif/Documents/llm/models/")).toBe("/home/danteif/Documents/llm/models/");
  });
});
