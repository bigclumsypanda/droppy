import type { AgentTool, StreamFn } from "@earendil-works/pi-agent-core";
import { createModels } from "@earendil-works/pi-ai";
import { fauxAssistantMessage, fauxProvider, fauxToolCall } from "@earendil-works/pi-ai/providers/faux";
import { describe, expect, it } from "vitest";

import type { SteeredMessage } from "@/Application/Agents/Interfaces/SteeredMessage";
import type { TurnInbox } from "@/Application/Agents/Interfaces/TurnInbox";
import type { PiAgentRunEvent } from "@/Application/Agents/Pi/Interfaces/PiAgentRunEvent";
import type { PiAgentRunRequest } from "@/Application/Agents/Pi/Interfaces/PiAgentRunRequest";
import { PiAgentEngineFactory } from "@/Application/Agents/Pi/Models/PiAgentEngineFactory";

type ResponseStep = Parameters<ReturnType<typeof fauxProvider>["setResponses"]>[0][number];

class CountingInbox implements TurnInbox
{
  readonly waiting: SteeredMessage[] = [];
  readonly taken: string[] = [];

  put(text: string): void
  {
    this.waiting.push({ id: `steer-${text}`, prompt: text, text, images: [], notice: false });
  }

  pending(): boolean
  {
    return this.waiting.length > 0;
  }

  take(): readonly SteeredMessage[]
  {
    const all = this.waiting.splice(0);
    this.taken.push(...all.map((message) => message.text));

    return all;
  }

  restore(messages: readonly SteeredMessage[]): void
  {
    this.waiting.unshift(...messages);
  }

  subscribe(): () => void
  {
    return () => undefined;
  }
}

async function run(
  script: readonly ResponseStep[],
  inbox: TurnInbox,
  tools: readonly AgentTool[] = [],
  signal?: AbortSignal,
  observe?: PiAgentRunRequest["observe"],
  unheard?: PiAgentRunRequest["unheard"],
): Promise<PiAgentRunEvent[]>
{
  const faux = fauxProvider({ models: [{ id: "faux-steer", reasoning: false, input: ["text", "image"] }] });
  const models = createModels();
  models.setProvider(faux.provider);
  faux.setResponses([...script]);
  const streamFn: StreamFn = (model, context, options) => models.streamSimple(model, context, options);
  const engine = PiAgentEngineFactory.create({ streamFn, now: () => 2000 });
  const events: PiAgentRunEvent[] = [];

  for await (
    const event of engine.run({
      systemPrompt: "Steer test.",
      history: [],
      prompt: "Begin",
      images: [],
      model: faux.getModel(),
      thinkingLevel: "off",
      tools: [...tools],
      inbox,
      ...(signal === undefined ? {} : { abortSignal: signal }),
      ...(observe === undefined ? {} : { observe }),
      ...(unheard === undefined ? {} : { unheard }),
    })
  ) {
    events.push(event);
  }

  return events;
}

function tool(name: string, onExecute: () => void): AgentTool
{
  return {
    name,
    label: name,
    description: name,
    parameters: { type: "object", properties: {} },
    execute: () => {
      onExecute();

      return Promise.resolve({ content: [{ type: "text", text: `${name}:ok` }], details: {} });
    },
  };
}

function roles(events: readonly PiAgentRunEvent[]): readonly unknown[]
{
  const replay = events.find((event) => event.type === "replay");

  return replay?.type === "replay" ? replay.replay.messages.map((message) => message["role"]) : [];
}

describe("PiAgentEngine steering", () => {
  it("hands a message that came during a call to the model right after it, in the same run, once", async () => {
    const inbox = new CountingInbox();
    const events = await run([fauxAssistantMessage(fauxToolCall("work", {})), fauxAssistantMessage("answered both")], inbox, [tool("work", () => inbox.put("also this"))]);

    expect(inbox.taken).toEqual(["also this"]);
    expect(events.filter((event) => event.type === "steered").flatMap((event) => (event.type === "steered" ? event.messages.map((message) => message.text) : []))).toEqual(["also this"]);
    expect(roles(events)).toEqual(["user", "assistant", "toolResult", "user", "assistant"]);
    expect(events.at(-1)).toMatchObject({ type: "completed", text: "answered both" });
  });

  it("keeps a run that would end going with what waits, instead of ending it", async () => {
    const inbox = new CountingInbox();
    inbox.put("one more thing");
    const events = await run([fauxAssistantMessage("first answer"), fauxAssistantMessage("second answer")], inbox);

    expect(inbox.taken).toEqual(["one more thing"]);
    expect(roles(events)).toEqual(["user", "assistant", "user", "assistant"]);
    const last = events.at(-1);

    expect(last?.type === "completed" ? last.text : "").toContain("second answer");
  });

  it("takes nothing from a run that was stopped, so it waits for the next turn", async () => {
    const inbox = new CountingInbox();
    const controller = new AbortController();

    await run([fauxAssistantMessage(fauxToolCall("work", {})), fauxAssistantMessage("never")], inbox, [tool("work", () => {
      inbox.put("for later");
      controller.abort();
    })], controller.signal);

    expect(inbox.taken).toEqual([]);
    expect(inbox.waiting.map((message) => message.text)).toEqual(["for later"]);
  });

  it("hands what observer mode saw meanwhile to the model with a call's result", async () => {
    const asked: [string, boolean][] = [];

    const events = await run([fauxAssistantMessage(fauxToolCall("work", {})), fauxAssistantMessage("seen")], new CountingInbox(), [tool("work", () => undefined)], undefined, (name, pictured) => {
      asked.push([name, pictured]);

      return Promise.resolve({ summary: "[Observer mode, while you worked] The screen 2 s after your last look.", image: { mediaType: "image/jpeg", dataBase64: "AAAA" } });
    });

    const replay = events.find((event) => event.type === "replay");
    const result = replay?.type === "replay" ? replay.replay.messages.find((message) => message["role"] === "toolResult") : undefined;

    expect(asked).toEqual([["work", false]]);

    expect(result?.["content"]).toEqual([
      { type: "text", text: "work:ok" },
      { type: "text", text: "[Observer mode, while you worked] The screen 2 s after your last look." },
      { type: "image", data: "AAAA", mimeType: "image/jpeg" },
    ]);
  });

  it("goes on once after a step that only wrote text while the turn's keeper asks, the agent told it went unheard", async () => {
    let watched = 0;

    const events = await run(
      [fauxAssistantMessage("My answer, written."), fauxAssistantMessage(fauxToolCall("watch_screen", {})), fauxAssistantMessage("Written again."), fauxAssistantMessage("Never asked.")],
      new CountingInbox(),
      [tool("watch_screen", () => (watched += 1))],
      undefined,
      undefined,
      () => "[unheard]",
    );

    expect(watched).toBe(1);
    // The reminder after the first text; the second text after a call gets one too; the third would not.
    expect(roles(events)).toEqual(["user", "assistant", "user", "assistant", "toolResult", "assistant", "user", "assistant"]);
    expect(events.at(-1)).toMatchObject({ type: "completed" });
  });
});
