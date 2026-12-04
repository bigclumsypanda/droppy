import type { AgentTool, StreamFn } from "@earendil-works/pi-agent-core";
import { createModels } from "@earendil-works/pi-ai";
import { fauxAssistantMessage, fauxProvider, fauxText, fauxThinking, fauxToolCall } from "@earendil-works/pi-ai/providers/faux";
import { describe, expect, it } from "vitest";

import type { PiAgentRunEvent } from "@/Application/Agents/Pi/Interfaces/PiAgentRunEvent";
import type { PiAgentRunRequest } from "@/Application/Agents/Pi/Interfaces/PiAgentRunRequest";
import { PiAgentEngineFactory } from "@/Application/Agents/Pi/Models/PiAgentEngineFactory";

type ResponseStep = Parameters<ReturnType<typeof fauxProvider>["setResponses"]>[0][number];

interface HarnessOptions
{
  readonly tools?: readonly AgentTool[];
  readonly allowedToolNames?: ReadonlySet<string>;
  readonly maxSteps?: number;
}

interface Harness
{
  run(overrides?: Partial<PiAgentRunRequest>): Promise<PiAgentRunEvent[]>;
  iterate(overrides?: Partial<PiAgentRunRequest>): AsyncIterable<PiAgentRunEvent>;
}

function createHarness(script: readonly ResponseStep[], options: HarnessOptions = {}): Harness
{
  const faux = fauxProvider({ models: [{ id: "faux-model", reasoning: true, input: ["text", "image"] }] });
  const models = createModels();
  models.setProvider(faux.provider);
  faux.setResponses([...script]);
  const streamFn: StreamFn = (model, context, streamOptions) => models.streamSimple(model, context, streamOptions);

  const engine = PiAgentEngineFactory.create({
    streamFn,
    now: () => 1000,
    ...(options.allowedToolNames === undefined ? {} : { allowedToolNames: options.allowedToolNames }),
    ...(options.maxSteps === undefined ? {} : { maxSteps: options.maxSteps }),
  });

  const buildRequest = (overrides: Partial<PiAgentRunRequest>): PiAgentRunRequest => ({
    systemPrompt: "You are a helpful assistant.",
    history: [],
    prompt: "Hello",
    images: [],
    model: faux.getModel(),
    thinkingLevel: "off",
    tools: [...(options.tools ?? [])],
    ...overrides,
  });

  const run = async (overrides: Partial<PiAgentRunRequest> = {}): Promise<PiAgentRunEvent[]> => {
    const events: PiAgentRunEvent[] = [];

    for await (const event of engine.run(buildRequest(overrides))) {
      events.push(event);
    }

    return events;
  };

  return { run, iterate: (overrides = {}) => engine.run(buildRequest(overrides)) };
}

function textTool(name: string, onExecute: (toolCallId: string) => void): AgentTool
{
  return {
    name,
    label: name,
    description: name,
    parameters: { type: "object", properties: { value: { type: "string" } } },
    execute: (toolCallId) => {
      onExecute(toolCallId);

      return Promise.resolve({ content: [{ type: "text", text: `${name}:ok` }], details: {} });
    },
  };
}

function deltas(events: readonly PiAgentRunEvent[], type: "text-delta" | "reasoning-delta"): string
{
  return events
    .filter((event): event is Extract<PiAgentRunEvent, { type: typeof type }> => event.type === type)
    .map((event) => event.delta)
    .join("");
}

describe("PiAgentEngine", () => {
  it("keeps text and reasoning on separate channels", async () => {
    const harness = createHarness([fauxAssistantMessage([fauxThinking("thinking-something"), fauxText("the answer")])]);
    const events = await harness.run();

    expect(deltas(events, "reasoning-delta")).toContain("thinking-something");
    expect(deltas(events, "text-delta")).toBe("the answer");
    expect(events.at(-1)).toMatchObject({ type: "completed", text: "the answer" });
  });

  it("executes a read-only tool call and continues", async () => {
    const executed: string[] = [];
    const harness = createHarness([fauxAssistantMessage(fauxToolCall("read_x", { value: "a" })), fauxAssistantMessage("done")], { tools: [textTool("read_x", (id) => executed.push(id))] });
    const events = await harness.run();

    expect(executed).toHaveLength(1);
    expect(events.filter((event) => event.type === "tool-start")).toHaveLength(1);
    expect(events.filter((event) => event.type === "tool-end")).toHaveLength(1);
    expect(events.at(-1)).toMatchObject({ type: "completed", text: "done", steps: 2, toolCalls: 1 });

    // Kept for later turns: the prompt, the call, its result and the answer, as the model saw them.
    const replay = events.find((event) => event.type === "replay");

    expect(replay?.type === "replay" ? replay.replay.messages.map((message) => message["role"]) : []).toEqual(["user", "assistant", "toolResult", "assistant"]);
  });

  it("can show the remaining file when the provider puts its announcement in a separate step", async () => {
    const executed: string[] = [];
    const goesOn = (onlySaid: boolean): string | null => onlySaid ? "Show the remaining file now." : null;

    const harness = createHarness([
      fauxAssistantMessage(fauxToolCall("show_file", { value: "first.mp3" })),
      fauxAssistantMessage(fauxToolCall("say", { value: "I'll show the other file." })),
      fauxAssistantMessage(fauxToolCall("show_file", { value: "second.mp3" })),
      fauxAssistantMessage(""),
    ], { tools: [textTool("say", () => executed.push("say")), textTool("show_file", () => executed.push("show_file"))] });

    const events = await harness.run({ goesOn });

    expect(executed).toEqual(["show_file", "say", "show_file"]);
    expect(events.at(-1)).toMatchObject({ type: "completed", toolCalls: 3 });
  });

  it("ends quietly when the provider replies with nothing after tools: only say is heard, so no written summary is asked for", async () => {
    const executed: string[] = [];

    const harness = createHarness([
      fauxAssistantMessage(fauxToolCall("read_x", {})),
      fauxAssistantMessage(""),
      fauxAssistantMessage("never asked"),
    ], { tools: [textTool("read_x", () => executed.push("read"))] });

    const events = await harness.run();

    expect(executed).toEqual(["read"]);
    expect(events.at(-1)).toMatchObject({ type: "completed", steps: 2, toolCalls: 1 });
  });

  it("propagates a tool error without crashing the run", async () => {
    const failing: AgentTool = {
      name: "explode",
      label: "explode",
      description: "always fails",
      parameters: { type: "object", properties: {} },
      execute: () => Promise.reject(new Error("tool exploded")),
    };

    const harness = createHarness([fauxAssistantMessage(fauxToolCall("explode", {})), fauxAssistantMessage("recovered")], { tools: [failing] });
    const events = await harness.run();
    const toolEnd = events.find((event): event is Extract<PiAgentRunEvent, { type: "tool-end" }> => event.type === "tool-end");

    expect(toolEnd?.isError).toBe(true);
    expect(events.at(-1)).toMatchObject({ type: "completed", text: "recovered" });
  });

  it("hints on a repeated failing call and stops the run on the third identical failure", async () => {
    const failing: AgentTool = {
      name: "explode",
      label: "explode",
      description: "always fails",
      parameters: { type: "object", properties: { value: { type: "number" } } },
      execute: () => Promise.reject(new Error("value is invalid")),
    };

    const repeated = fauxAssistantMessage(fauxToolCall("explode", { value: 0 }));
    const harness = createHarness([repeated, repeated, repeated, fauxAssistantMessage("never reached")], { tools: [failing] });
    const events = await harness.run();
    const errors = events.filter((event): event is Extract<PiAgentRunEvent, { type: "tool-end" }> => event.type === "tool-end");

    expect(errors).toHaveLength(3);
    expect(errors[0]?.output ?? "").not.toContain("already made this exact call");
    expect(errors[1]?.output ?? "").toContain("already made this exact call");
    expect(events.at(-1)).toMatchObject({ type: "completed", outcome: "step-limit", steps: 3 });
    expect(events.at(-1)).toHaveProperty("stopMessage");
  });

  it("does not stop when a failing call changes its arguments", async () => {
    const failing: AgentTool = {
      name: "explode",
      label: "explode",
      description: "always fails",
      parameters: { type: "object", properties: { value: { type: "number" } } },
      execute: () => Promise.reject(new Error("value is invalid")),
    };

    const harness = createHarness([
      fauxAssistantMessage(fauxToolCall("explode", { value: 1 })),
      fauxAssistantMessage(fauxToolCall("explode", { value: 2 })),
      fauxAssistantMessage(fauxToolCall("explode", { value: 3 })),
      fauxAssistantMessage("gave up politely"),
    ], { tools: [failing] });

    const events = await harness.run();

    expect(events.at(-1)).toMatchObject({ type: "completed", outcome: "completed", text: "gave up politely" });
  });

  it("blocks a tool call that is not in the allowed set", async () => {
    const executed: string[] = [];

    const harness = createHarness([fauxAssistantMessage(fauxToolCall("smuggled", {})), fauxAssistantMessage("blocked")], {
      tools: [textTool("smuggled", () => executed.push("smuggled"))],
      allowedToolNames: new Set(["read_x"]),
    });

    const events = await harness.run();
    const toolEnd = events.find((event): event is Extract<PiAgentRunEvent, { type: "tool-end" }> => event.type === "tool-end");

    expect(executed).toHaveLength(0);
    expect(toolEnd?.isError).toBe(true);
  });

  it("stops at the step limit and reports it", async () => {
    const harness = createHarness([
      fauxAssistantMessage(fauxToolCall("read_x", {})),
      fauxAssistantMessage(fauxToolCall("read_x", {})),
      fauxAssistantMessage(fauxToolCall("read_x", {})),
    ], { tools: [textTool("read_x", () => undefined)], maxSteps: 1 });

    const events = await harness.run();

    expect(events.at(-1)).toMatchObject({ type: "completed", outcome: "step-limit", steps: 1 });
  });

  it("cancels before the model streams when the signal is already aborted", async () => {
    const harness = createHarness([fauxAssistantMessage("never seen")]);
    const controller = new AbortController();
    controller.abort();
    const events = await harness.run({ abortSignal: controller.signal });

    expect(events).toEqual([{ type: "cancelled", text: "", steps: 0, toolCalls: 0 }]);
  });

  it("cancels while a tool is pending and releases it", async () => {
    let markStarted: () => void = () => undefined;

    const started = new Promise<void>((resolve) => {
      markStarted = resolve;
    });

    const pendingTool: AgentTool = {
      name: "slow",
      label: "slow",
      description: "waits until aborted",
      parameters: { type: "object", properties: {} },
      execute: (_id, _params, signal) => {
        markStarted();

        return new Promise((_resolve, reject) => {
          signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
        });
      },
    };

    const harness = createHarness([fauxAssistantMessage(fauxToolCall("slow", {})), fauxAssistantMessage("should be aborted")], { tools: [pendingTool] });
    const controller = new AbortController();
    const events: PiAgentRunEvent[] = [];

    const running = (async () => {
      for await (const event of harness.iterate({ abortSignal: controller.signal })) {
        events.push(event);
      }
    })();

    await started;
    controller.abort();
    await running;

    expect(events.at(-1)).toMatchObject({ type: "cancelled" });
  });
});
