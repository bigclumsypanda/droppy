// @vitest-environment jsdom
import type { StreamFn } from "@earendil-works/pi-agent-core";
import { type Context, createModels, getCurrentSystemPrompt, getCurrentTools } from "@earendil-works/pi-ai";
import { fauxAssistantMessage, fauxProvider, fauxToolCall } from "@earendil-works/pi-ai/providers/faux";
import { describe, expect, it } from "vitest";

import type { AgentProjectResources } from "@/Application/Agents/Interfaces/AgentProjectResources";
import type { ProjectRunContext } from "@/Application/Agents/Interfaces/ProjectRunContext";
import type { PiModelRuntime } from "@/Application/Agents/Pi/Interfaces/PiModelRuntime";
import type { DroppyAgentEvent } from "@/Application/Agents/Types/DroppyAgentEvent";
import type { ChatAssistantMessage } from "@/Application/Chat/Interfaces/ChatAssistantMessage";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { createDocumentAgentRuntime } from "@/Views/Models/Chat/Runtime/DocumentAgentRuntime";

interface CapturedRequest
{
  readonly systemPrompt: string | undefined;
  readonly messages: Context["messages"];
  readonly toolNames: readonly string[];
}

const PROJECT = { id: "project-1", name: "Pilot episode" };

const CONTEXT: ProjectRunContext = {
  projectId: PROJECT.id,
  projectName: PROJECT.name,
  projectRevision: 1,
  coordinator: () => null,
};

const RESOURCES: AgentProjectResources = {
  description: "",
  instructions: "Project guidance.",
  skills: [{ name: "dialogue", description: "Writes dialogue." }],
  loadSkill: (name) => Promise.resolve(name === "dialogue" ? { name, description: "Writes dialogue.", body: "Skill body.", resources: [] } : null),
  readSkillResource: () => Promise.resolve(null),
};

function fakeRuntime(responses: Parameters<ReturnType<typeof fauxProvider>["setResponses"]>[0], captured: CapturedRequest[] = [], beforeResolve: Promise<void> = Promise.resolve()): PiModelRuntime
{
  const faux = fauxProvider({ models: [{ id: "faux-model", reasoning: true, input: ["text", "image"] }] });
  const models = createModels();
  models.setProvider(faux.provider);
  faux.setResponses(responses);

  const streamFn: StreamFn = (model, context, options) => {
    captured.push({ systemPrompt: getCurrentSystemPrompt(context.messages), messages: [...context.messages], toolNames: getCurrentTools(context.messages).map((tool) => tool.name) });

    return models.streamSimple(model, context, options);
  };

  return {
    streamFn,
    resolveModel: async () => {
      await beforeResolve;

      return faux.getModel();
    },
    supportedThinkingLevels: () => ["off"],
    clampThinkingLevel: (_model, level) => level,
    thinkingBudgets: () => Promise.resolve(undefined),
  };
}

function assistantMessage(text: string): ChatAssistantMessage
{
  return {
    id: "assistant",
    role: "assistant",
    text,
    reasoning: "",
    blocks: [],
    status: "complete",
    truncated: false,
    runId: null,
    documentId: "document",
    chatId: "chat-1",
    profileId: null,
    modelId: null,
    tools: [],
    error: null,
    committedOperationIds: [],
    createdAt: "2026-01-01T00:00:01.000Z",
    updatedAt: "2026-01-01T00:00:01.000Z",
  };
}

async function fixture(): Promise<{ bridge: MockNativeBridge; dispose: () => Promise<void> }>
{
  const bridge = new MockNativeBridge();
  const persistence = DatabaseServiceFactory.create(bridge);
  await persistence.init();

  return {
    bridge,
    dispose: async () => {
      await persistence.close();
    },
  };
}

const BASE_REQUEST = {
  chatId: "chat-1",
  profileId: "profile-1",
  modelId: "faux-model",
  reasoningEffort: null,
  images: [],
  history: [],
  onEvent: () => undefined,
} as const;

describe("PiDocumentAgentRunner", () => {
  it("runs a project tool and offers no SVG, frame or pack tool", async () => {
    const captured: CapturedRequest[] = [];
    const piModelRuntime = fakeRuntime([fauxAssistantMessage(fauxToolCall("list_files", {})), fauxAssistantMessage("Used the skill."), fauxAssistantMessage("")], captured);
    const { bridge, dispose } = await fixture();
    let requestedProjectId: string | null = null;

    const runner = createDocumentAgentRuntime({
      bridge,
      piModelRuntime,
      getProjectRunContext: () => CONTEXT,
      getProjectAgentResources: (projectId) => {
        requestedProjectId = projectId;

        return Promise.resolve(RESOURCES);
      },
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
    const outcome = await runner.runTurn({ ...BASE_REQUEST, prompt: "Use the dialogue skill.", signal: new AbortController().signal, onEvent: (event) => events.push(event) });

    expect(requestedProjectId).toBe(PROJECT.id);
    expect(events.some((event) => event.type === "tool-result" && event.toolName === "list_files" && event.category === "read")).toBe(true);
    expect(outcome.result.outcome).toBe("completed");
    expect(outcome.result.finalText).toContain("Used the skill.");
    expect(captured[0]?.toolNames).toContain("list_files");
    expect(captured[0]?.toolNames.filter((name) => /layer|frame|pack|render|sorting|export|place|trace|story|entity|scene|shot/u.test(name))).toEqual([]);
    expect(captured[0]?.systemPrompt).toContain("You answer only by calling tools");
    expect(captured[0]?.systemPrompt).not.toMatch(/SVG editor|# Frames|draw order/iu);

    await dispose();
  });

  it("keeps the cacheable prefix stable across turns and carries per-turn state in the newest message", async () => {
    const captured: CapturedRequest[] = [];
    const piModelRuntime = fakeRuntime([fauxAssistantMessage("Hello."), fauxAssistantMessage("Nothing to change.")], captured);
    const { bridge, dispose } = await fixture();

    const runner = createDocumentAgentRuntime({ bridge, piModelRuntime, getProjectRunContext: () => CONTEXT, getProjectAgentResources: () => Promise.resolve(RESOURCES) });

    await runner.runTurn({ ...BASE_REQUEST, prompt: "Hi.", signal: new AbortController().signal });

    await runner.runTurn({
      ...BASE_REQUEST,
      prompt: "Thanks.",
      signal: new AbortController().signal,
      history: [{ id: "u1", role: "user", text: "Hi.", attachments: [], createdAt: "2026-01-01T00:00:00.000Z" }, { ...assistantMessage("Hello."), id: "a1" }],
    });

    const [firstTurn, secondTurn] = captured;
    expect(secondTurn?.systemPrompt).toBe(firstTurn?.systemPrompt);
    expect(secondTurn?.toolNames).toEqual(firstTurn?.toolNames);
    expect(firstTurn?.systemPrompt).not.toContain("revision");

    const newest = secondTurn?.messages.at(-1);
    const newestText = newest?.role === "user" && Array.isArray(newest.content) ? newest.content.map((part) => part.type === "text" ? part.text : "").join("") : "";
    expect(newestText).toContain("<turn-context>");
    expect(newestText).toContain("Project: Pilot episode");
    expect(newestText.endsWith("Thanks.")).toBe(true);
    expect(secondTurn?.messages.slice(0, 3).map((message) => message.role)).toEqual(["system", "user", "assistant"]);

    await dispose();
  });

  it("refuses to run without an open project", async () => {
    const piModelRuntime = fakeRuntime([fauxAssistantMessage("unused")]);
    const { bridge, dispose } = await fixture();
    const request = { ...BASE_REQUEST, prompt: "hi", signal: new AbortController().signal };

    await expect(createDocumentAgentRuntime({ bridge, piModelRuntime, getProjectRunContext: () => null }).runTurn(request)).rejects.toThrow("no project is open");

    await dispose();
  });

  it("does not start a provider request when the turn is already aborted", async () => {
    const captured: CapturedRequest[] = [];
    const piModelRuntime = fakeRuntime([fauxAssistantMessage("never seen")], captured);
    const { bridge, dispose } = await fixture();
    const runner = createDocumentAgentRuntime({ bridge, piModelRuntime, getProjectRunContext: () => CONTEXT });
    const controller = new AbortController();

    controller.abort();

    const outcome = await runner.runTurn({ ...BASE_REQUEST, prompt: "hi", signal: controller.signal });

    expect(captured).toHaveLength(0);
    expect(outcome.result.outcome).toBe("cancelled");

    await dispose();
  });

  it("cancels a turn when context switches during model resolution", async () => {
    let releaseResolution = (): void => undefined;

    const resolutionGate = new Promise<void>((resolve) => {
      releaseResolution = resolve;
    });

    const captured: CapturedRequest[] = [];
    const piModelRuntime = fakeRuntime([fauxAssistantMessage("never seen")], captured, resolutionGate);
    const { bridge, dispose } = await fixture();
    const runner = createDocumentAgentRuntime({ bridge, piModelRuntime, getProjectRunContext: () => CONTEXT });
    const running = runner.runTurn({ ...BASE_REQUEST, prompt: "hi", signal: new AbortController().signal });

    await Promise.resolve();
    runner.switchContext(null);
    releaseResolution();
    const outcome = await running;

    expect(captured).toHaveLength(0);
    expect(outcome.result.outcome).toBe("cancelled");

    await dispose();
  });
});
