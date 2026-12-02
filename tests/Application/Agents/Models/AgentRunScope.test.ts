import { describe, expect, it } from "vitest";

import { AgentRunScopeModel } from "@/Application/Agents/Models/AgentRunScope";

describe("AgentRunScopeModel", () => {
  it("rejects blank ids at capture", () => {
    expect(() => AgentRunScopeModel.capture({ projectId: " ", chatId: "chat-1", projectRevision: 1 })).toThrow();
    expect(() => AgentRunScopeModel.capture({ projectId: "project-1", chatId: "", projectRevision: 1 })).toThrow();
  });
});
