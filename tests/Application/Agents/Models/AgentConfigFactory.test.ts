import { describe, expect, it } from "vitest";

import { AgentConfigFactory } from "@/Application/Agents/Models/AgentConfigFactory";

describe("AgentConfigFactory", () => {
  it("names the agent as the user named the companion", () => {
    const named = AgentConfigFactory.createChatAgent("Drip").instructions;

    expect(named).toContain("# Drip\nYou are Drip, the user's voice companion");
    expect(named).not.toContain("{{name}}");
    expect(AgentConfigFactory.createChatAgent("  ").instructions).toContain("You are Droppy,");
  });
});
