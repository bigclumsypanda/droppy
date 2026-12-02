import { describe, expect, it } from "vitest";

import { READ_SETTINGS_TOOL } from "@/Application/Agents/Config/AgentToolNames";
import type { DocumentAgentTurnRequest } from "@/Application/Agents/Interfaces/DocumentAgentTurnRequest";
import type { DocumentAgentRuntimeDependencies } from "@/Views/Models/Chat/Interfaces/DocumentAgentRuntimeDependencies";
import { ChatTurnTools } from "@/Views/Models/Chat/Runtime/ChatTurnTools";
import type { ObserverTurn } from "@/Views/Models/Chat/Runtime/ObserverTurn";

const request = { chatId: "turn-tools-chat", profileId: "p", modelId: "m", prompt: "", images: [], history: [] } as unknown as DocumentAgentTurnRequest;
const observer = { tools: () => [] } as unknown as ObserverTurn;

function names(skillsOff: readonly string[], announced: ReadonlySet<string> | null, settings = true): readonly string[]
{
  const dependencies = {
    skillsOff: () => skillsOff,
    ...(settings ? { settings: { report: () => Promise.resolve("") } } : {}),
  } as unknown as DocumentAgentRuntimeDependencies;

  const tools = ChatTurnTools.assemble(dependencies, { request, scoped: {} as never, runScope: { chatId: "turn-tools-chat" } as never, resources: null, observer, announced });

  return tools.definitions.map((definition) => definition.name);
}

describe("ChatTurnTools", () => {
  it("offers read_settings while Droppy's guide is on", () => {
    expect(names([], null)).toContain(READ_SETTINGS_TOOL);
  });

  it("leaves it out of a new chat while the guide is off, and keeps it declared in a chat already told of it", () => {
    expect(names(["droppy-guide"], null)).not.toContain(READ_SETTINGS_TOOL);
    expect(names(["droppy-guide"], new Set([READ_SETTINGS_TOOL]))).toContain(READ_SETTINGS_TOOL);
  });

  it("has no such tool without a settings source", () => {
    expect(names([], null, false)).not.toContain(READ_SETTINGS_TOOL);
  });
});
