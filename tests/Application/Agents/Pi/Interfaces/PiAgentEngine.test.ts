import type { AgentTool, StreamFn } from "@earendil-works/pi-agent-core";
import { createModels } from "@earendil-works/pi-ai";
import { fauxAssistantMessage, fauxProvider, fauxText, fauxThinking, fauxToolCall } from "@earendil-works/pi-ai/providers/faux";
import { afterEach, describe, expect, it, vi } from "vitest";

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

  it("goes on after a step that only spoke or spoke and showed: the run ends when the model calls nothing", async () => {
    const executed: string[] = [];

    const harness = createHarness([
      fauxAssistantMessage([fauxToolCall("say", { value: "Here is the plan, now I start." }), fauxToolCall("show_markdown", { value: "plan" })]),
      fauxAssistantMessage(fauxToolCall("say", { value: "The board is clear, putting the facts up." })),
      fauxAssistantMessage(fauxToolCall("say", { value: "Still on it." })),
      fauxAssistantMessage(fauxToolCall("show_markdown", { value: "facts" })),
      fauxAssistantMessage(""),
    ], { tools: [textTool("say", () => executed.push("say")), textTool("show_markdown", () => executed.push("show"))] });

    const events = await harness.run();

    expect(executed).toEqual(["say", "show", "say", "say", "show"]);
    expect(events.at(-1)).toMatchObject({ type: "completed", outcome: "completed", steps: 5, toolCalls: 5 });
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

  it("hints on a repeated failing call and leaves it to the model to change course", async () => {
    const failing: AgentTool = {
      name: "explode",
      label: "explode",
      description: "always fails",
      parameters: { type: "object", properties: { value: { type: "number" } } },
      execute: () => Promise.reject(new Error("value is invalid")),
    };

    const repeated = fauxAssistantMessage(fauxToolCall("explode", { value: 0 }));
    const harness = createHarness([repeated, repeated, repeated, fauxAssistantMessage("changed course")], { tools: [failing] });
    const events = await harness.run();
    const errors = events.filter((event): event is Extract<PiAgentRunEvent, { type: "tool-end" }> => event.type === "tool-end");

    expect(errors).toHaveLength(3);
    expect(errors[0]?.output ?? "").not.toContain("already made this exact call");
    expect(errors[1]?.output ?? "").toContain("already made this exact call");
    expect(events.at(-1)).toMatchObject({ type: "completed", outcome: "completed", text: "changed course", steps: 4 });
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

  describe("when the provider fails for a moment", () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it("waits and goes on from the last step, as pi does, keeping what was done", async () => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      const executed: string[] = [];

      const harness = createHarness([
        fauxAssistantMessage(fauxToolCall("read_x", { value: "a" })),
        fauxAssistantMessage("", { stopReason: "error", errorMessage: "API error (503): The backend is temporarily overloaded" }),
        fauxAssistantMessage("finished"),
      ], { tools: [textTool("read_x", () => executed.push("read"))] });

      const events: PiAgentRunEvent[] = [];

      const running = (async () => {
        for await (const event of harness.iterate()) {
          events.push(event);
        }
      })();

      await vi.advanceTimersByTimeAsync(2_500);
      await running;

      expect(executed).toEqual(["read"]);
      expect(events.filter((event) => event.type === "started")).toHaveLength(1);
      expect(events.at(-1)).toMatchObject({ type: "completed", text: "finished" });

      const replay = events.find((event) => event.type === "replay");

      expect(replay?.type === "replay" ? replay.replay.messages.map((message) => message["role"]) : []).toEqual(["user", "assistant", "toolResult", "assistant"]);
      expect(JSON.stringify(replay)).not.toContain("overloaded");
    });

    it("drops a reply that broke off mid-stream, names the calls it left unfinished and goes on", async () => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      const executed: string[] = [];

      const harness = createHarness([
        fauxAssistantMessage([fauxText("Let me look"), fauxToolCall("read_x", { value: "half" })], { stopReason: "error", errorMessage: "provider response stream was interrupted: connection reset" }),
        fauxAssistantMessage(fauxToolCall("read_x", { value: "whole" })),
        fauxAssistantMessage("done"),
      ], { tools: [textTool("read_x", () => executed.push("read"))] });

      const events: PiAgentRunEvent[] = [];

      const running = (async () => {
        for await (const event of harness.iterate()) {
          events.push(event);
        }
      })();

      await vi.advanceTimersByTimeAsync(2_500);
      await running;

      const retrying = events.find((event) => event.type === "retrying");

      expect(executed).toEqual(["read"]);
      expect(retrying?.type === "retrying" ? retrying.calls.map((call) => call.toolName) : []).toEqual(["read_x"]);
      const last = events.at(-1);

      expect(last?.type === "completed" && last.text.endsWith("done")).toBe(true);

      const replay = events.find((event) => event.type === "replay");

      expect(JSON.stringify(replay)).not.toContain("half");
    });

    it("gives up after three tries and reports the error", async () => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      const overloaded = fauxAssistantMessage("", { stopReason: "error", errorMessage: "429 Too Many Requests" });
      const harness = createHarness([overloaded, overloaded, overloaded, overloaded, fauxAssistantMessage("never")]);
      const events: PiAgentRunEvent[] = [];

      const running = (async () => {
        for await (const event of harness.iterate()) {
          events.push(event);
        }
      })();

      await vi.advanceTimersByTimeAsync(20_000);
      await running;

      expect(events.at(-1)).toMatchObject({ type: "error", message: "429 Too Many Requests" });
    });

    it("does not try again an error that would fail the same way", async () => {
      const harness = createHarness([fauxAssistantMessage("", { stopReason: "error", errorMessage: "insufficient_quota: billing" }), fauxAssistantMessage("never")]);
      const events = await harness.run();

      expect(events.at(-1)).toMatchObject({ type: "error" });
    });

    it("stops waiting when the user stops the turn", async () => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      const harness = createHarness([fauxAssistantMessage("", { stopReason: "error", errorMessage: "fetch failed: connection reset" }), fauxAssistantMessage("never")]);
      const controller = new AbortController();
      const events: PiAgentRunEvent[] = [];

      const running = (async () => {
        for await (const event of harness.iterate({ abortSignal: controller.signal })) {
          events.push(event);
        }
      })();

      await vi.advanceTimersByTimeAsync(500);
      controller.abort();
      await running;

      expect(events.at(-1)).toMatchObject({ type: "cancelled" });
    });
  });

  it("keeps a stopped turn for later turns as the model saw it, the unfinished call included", async () => {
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
          signal?.addEventListener("abort", () => reject(new Error("stopped by the user")), { once: true });
        });
      },
    };

    const harness = createHarness([fauxAssistantMessage(fauxToolCall("slow", {})), fauxAssistantMessage("never")], { tools: [pendingTool] });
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

    const replay = events.find((event) => event.type === "replay");

    const kept = replay?.type === "replay" ? replay.replay.messages : [];

    expect(kept.map((message) => message["role"])).toEqual(["user", "assistant", "toolResult", "assistant"]);
    expect(JSON.stringify(kept[2])).toContain("stopped by the user");
    expect(kept[3]?.["stopReason"]).toBe("aborted");
    expect(events.at(-1)).toMatchObject({ type: "cancelled" });
  });
});
