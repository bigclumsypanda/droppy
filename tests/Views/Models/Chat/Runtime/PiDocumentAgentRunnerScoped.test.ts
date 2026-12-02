// @vitest-environment jsdom
import type { StreamFn } from "@earendil-works/pi-agent-core";
import { createModels } from "@earendil-works/pi-ai";
import { fauxAssistantMessage, fauxProvider, fauxToolCall } from "@earendil-works/pi-ai/providers/faux";
import { describe, expect, it } from "vitest";

import type { AgentProjectResources } from "@/Application/Agents/Interfaces/AgentProjectResources";
import type { ProjectRunContext } from "@/Application/Agents/Interfaces/ProjectRunContext";
import type { PiModelRuntime } from "@/Application/Agents/Pi/Interfaces/PiModelRuntime";
import type { DroppyAgentEvent } from "@/Application/Agents/Types/DroppyAgentEvent";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import type { OpenProjectState } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectState";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { createDocumentAgentRuntime } from "@/Views/Models/Chat/Runtime/DocumentAgentRuntime";

import { projectFile, projectState } from "@test/ProjectFileFixtures";

function fakeRuntime(responses: Parameters<ReturnType<typeof fauxProvider>["setResponses"]>[0]): PiModelRuntime
{
  const faux = fauxProvider({ models: [{ id: "faux-model", reasoning: true, input: ["text", "image"] }] });
  const models = createModels();
  models.setProvider(faux.provider);
  faux.setResponses(responses);
  const streamFn: StreamFn = (model, context, options) => models.streamSimple(model, context, options);

  return {
    streamFn,
    resolveModel: () => Promise.resolve(faux.getModel()),
    supportedThinkingLevels: () => ["off"],
    clampThinkingLevel: (_model, level) => level,
    thinkingBudgets: () => Promise.resolve(undefined),
  };
}

async function fixture(): Promise<{
  readonly bridge: MockNativeBridge;
  readonly coordinator: OpenProjectState;
  readonly dispose: () => Promise<void>;
}>
{
  const bridge = new MockNativeBridge();
  const persistence = DatabaseServiceFactory.create(bridge);
  await persistence.init();
  const coordinator = projectState(projectFile());

  return {
    bridge,
    coordinator,
    dispose: async () => {
      await persistence.close();
    },
  };
}

function scopedContext(coordinator: OpenProjectState, projectRevision: number): ProjectRunContext
{
  return { projectId: "project-1", projectName: "Pilot", projectRevision, coordinator: () => coordinator };
}

describe("PiDocumentAgentRunner scoped runs", () => {
  it("keys the run to the project", async () => {
    const { bridge, coordinator, dispose } = await fixture();

    const runner = createDocumentAgentRuntime({
      bridge,
      piModelRuntime: fakeRuntime([]),
      getProjectRunContext: () => scopedContext(coordinator, coordinator.revision),
    });

    expect(runner.contextKeyFor("chat-9"))?.toBe("project:project-1/chat:chat-9");
    expect(runner.contextKeyFor("chat-9"))?.toContain("/chat:chat-9");

    await dispose();
  });

  it("fails a tool call closed once another project replaces the run's mid-stream", async () => {
    const { bridge, coordinator, dispose } = await fixture();

    const piModelRuntime = fakeRuntime([
      fauxAssistantMessage(fauxToolCall("list_files", {})),
      fauxAssistantMessage("Used the skill."),
    ]);

    const resources: AgentProjectResources = {
      description: "",
      instructions: "",
      skills: [{ name: "dialogue", description: "Writes dialogue." }],
      loadSkill: () => Promise.resolve({ name: "dialogue", description: "Writes dialogue.", body: "Skill body.", resources: [] }),
      readSkillResource: () => Promise.resolve(null),
    };

    // Simulates another project opening between the tool request and its execution.
    let activeProjectId: string | null = null;

    const runner = createDocumentAgentRuntime({
      bridge,
      piModelRuntime,
      getProjectRunContext: () => {
        const context = scopedContext(coordinator, coordinator.revision);

        return { ...context, projectId: activeProjectId ?? context.projectId };
      },
      getProjectAgentResources: () => Promise.resolve(resources),
      getWorkspaceTools: () => ({
        tools: {
          port: bridge,
          web: {
            search: () => Promise.resolve({ results: [], answeredBy: [], note: null, unavailable: false }),
            read: () => Promise.reject(new Error("offline")),
            download: () => Promise.reject(new Error("offline")),
          },
          place: () => Promise.resolve({ folder: "/home/user", home: "/home/user" }),
        },
        windows: false,
      }),
    });

    const events: DroppyAgentEvent[] = [];

    const outcome = await runner.runTurn({
      chatId: "chat-1",
      prompt: "Use the dialogue skill.",
      profileId: "profile-1",
      modelId: "faux-model",
      reasoningEffort: null,
      images: [],
      history: [],
      signal: new AbortController().signal,
      onEvent: (event) => {
        events.push(event);

        if (event.type === "tool-requested" && event.toolName === "list_files") {
          activeProjectId = "another-project";
        }
      },
    });

    // Once the run goes stale, `emit` gates on `isCurrent()`: no events reach the caller, the call never runs and the run
    // stops.
    expect(outcome.result.outcome).toBe("cancelled");
    expect(events.some((event) => event.type === "tool-requested" && event.toolName === "list_files")).toBe(true);
    expect(events.some((event) => event.type === "tool-execution-started")).toBe(false);
    expect(events.some((event) => event.type === "tool-result")).toBe(false);

    await dispose();
  });
});
