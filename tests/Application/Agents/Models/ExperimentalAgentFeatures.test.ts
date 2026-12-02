import { describe, expect, it } from "vitest";

import type { ScopedToolSetDependencies } from "@/Application/Agents/Interfaces/ScopedToolSetDependencies";
import { AgentToolSetFactory } from "@/Application/Agents/Tools/AgentToolSetFactory";

import { experimentalProbeFeatures } from "@test/Fakes/ExperimentalProbeFeatures";

const RUN: ScopedToolSetDependencies = {
  context: { projectId: "project-1", projectName: "Pilot", projectRevision: 1, coordinator: () => null },
  scope: { projectId: "project-1", chatId: "chat-1", projectRevision: 1 },
  resources: null,
};

describe("ExperimentalAgentFeatures", () => {
  it("offers an experiment's tools and guidance only while it is on", () => {
    const { experiments, toggle } = experimentalProbeFeatures();
    const names = (): readonly string[] => AgentToolSetFactory.scoped(RUN, experiments).map((tool) => tool.name);

    expect(names()).not.toContain("trace_probe");
    expect(experiments.instructions()).toEqual([]);

    toggle(true);

    expect(names()).toContain("trace_probe");
    expect(experiments.instructions()).toEqual(["# Probe guidance"]);
  });

  it("refuses a tool bound before its experiment was switched off", async () => {
    const { experiments, toggle } = experimentalProbeFeatures();

    toggle(true);

    const [tool] = experiments.tools(RUN);

    toggle(false);

    const outcome = await tool?.handle({}, { contextKey: "chat", isCurrent: () => true });

    expect(outcome).toMatchObject({ ok: false, error: expect.stringContaining("Agent page") as unknown });
  });
});
