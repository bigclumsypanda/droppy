import type { AgentMessage, StreamFn } from "@earendil-works/pi-agent-core";
import type { AssistantMessage, Message, TranscriptContext } from "@earendil-works/pi-ai";
import { describe, expect, it } from "vitest";

import { COMPACTION_SUMMARY_OPENING, COMPACTION_UPDATE_PROMPT } from "@/Application/Agents/Pi/Config/PiCompactionConfig";
import { PiCompactionCut } from "@/Application/Agents/Pi/Models/PiCompactionCut";
import { PiCompactionMemory } from "@/Application/Agents/Pi/Models/PiCompactionMemory";
import { PiContextCompactor } from "@/Application/Agents/Pi/Models/PiContextCompactor";
import { PiConversationText } from "@/Application/Agents/Pi/Models/PiConversationText";
import type { PiModel } from "@/Application/Agents/Pi/Types/PiModel";

const usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } };

const model = { id: "compactor-model", name: "compactor-model", api: "openai-completions", provider: "compactor-provider", contextWindow: 10_000, maxTokens: 4_096 } as unknown as PiModel;

const user = (text: string): Message => ({ role: "user", content: [{ type: "text", text }], timestamp: 0 });

const reply = (text: string): Message => ({ role: "assistant", content: [{ type: "text", text }], api: model.api, provider: model.provider, model: model.id, usage, stopReason: "stop", timestamp: 0 });

const call = (id: string): Message => ({
  role: "assistant",
  content: [{ type: "toolCall", id, name: "read_file", arguments: { path: `notes-${id}.md` } }],
  api: model.api,
  provider: model.provider,
  model: model.id,
  usage,
  stopReason: "toolUse",
  timestamp: 0,
});

const result = (id: string, text: string): Message => ({ role: "toolResult", toolCallId: id, toolName: "read_file", content: [{ type: "text", text }], isError: false, timestamp: 0 });

const system = { role: "system", content: "Be Droppy." } as unknown as Message;

/** About `tokens` tokens of words (four characters a token). */
const words = (tokens: number, mark: string): string => `${mark} `.repeat(Math.ceil(tokens * 4 / (mark.length + 1)));

const summarizer = (summary: string, stopReason: AssistantMessage["stopReason"] = "stop"): { readonly streamFn: StreamFn; readonly asked: string[] } => {
  const asked: string[] = [];

  const streamFn = ((_model: unknown, context: TranscriptContext) => {
    const last = context.messages.at(-1);

    asked.push(last?.role === "user" && typeof last.content !== "string" ? last.content.map((part) => part.type === "text" ? part.text : "").join("") : "");

    return { result: () => Promise.resolve({ ...reply(summary), stopReason }) };
  }) as unknown as StreamFn;

  return { streamFn, asked };
};

const texts = (messages: readonly AgentMessage[]): string[] =>
  messages.map((message) => {
    const content = message.content;

    return typeof content === "string" ? content : content.map((part) => part.type === "text" ? part.text : part.type).join("");
  });

describe("PiCompactionCut", () => {
  it("keeps the newest messages worth the budget and never cuts a tool call from its result", () => {
    const messages = [user(words(500, "old")), call("a"), result("a", words(3_000, "big")), reply(words(100, "said"))];

    // The budget is reached inside the result: the cut moves on to the next reply, the call and its result summarized together.
    expect(PiCompactionCut.find(messages, 1_000)).toBe(3);
    // A result last that alone outgrows the budget: the cut falls before its call, not between them.
    expect(PiCompactionCut.find(messages.slice(0, 3), 1_000)).toBe(1);
    expect(PiCompactionCut.find(messages, 10_000)).toBe(0);
  });
});

describe("PiConversationText", () => {
  it("writes who said what, the calls and their cut results, and names pictures", () => {
    const text = PiConversationText.of([user("Open my notes"), call("b"), result("b", "x".repeat(2_500)), reply("Done.")]);

    expect(text).toContain("[User]: Open my notes");
    expect(text).toContain('[Assistant tool calls]: read_file({"path":"notes-b.md"})');
    expect(text).toContain("[... 500 more characters truncated]");
    expect(text).toContain("[Assistant]: Done.");
  });
});

describe("PiContextCompactor", () => {
  it("leaves a request within nine tenths of the window as it is", async () => {
    const { streamFn, asked } = summarizer("compactor-unused summary");
    const compactor = new PiContextCompactor({ streamFn, model, memory: new PiCompactionMemory(), chat: "compactor-small", now: () => 0 });
    const messages = [system, user("Hello"), reply("Hi")];

    expect(await compactor.fit(messages)).toEqual(messages);
    expect(asked).toEqual([]);
  });

  it("summarizes the older part of a full request, keeps the newest whole, and reuses the summary after", async () => {
    const { streamFn, asked } = summarizer("compactor-first summary");
    const memory = new PiCompactionMemory();
    const compactor = new PiContextCompactor({ streamFn, model, memory, chat: "compactor-full", now: () => 0 });
    const older = [user(words(4_000, "first")), reply(words(4_000, "answer"))];
    const newer = [user(`What next? ${words(1_500, "ask")}`), call("c"), result("c", words(1_500, "notes"))];

    const fitted = await compactor.fit([system, ...older, ...newer]);

    expect(asked).toHaveLength(1);
    expect(asked[0]).toContain("[User]: first");
    expect(texts(fitted)[0]).toBe("Be Droppy.");
    expect(texts(fitted)[1]).toContain(`${COMPACTION_SUMMARY_OPENING}\n\n<summary>\ncompactor-first summary\n</summary>`);
    expect(fitted.slice(2)).toEqual(newer);

    // The next request of the chat starts the same way, without asking for the summary again.
    const again = await compactor.fit([system, ...older, ...newer, reply("Read them.")]);

    expect(asked).toHaveLength(1);
    expect(again.slice(0, 2)).toEqual(fitted.slice(0, 2));
  });

  it("summarizes everything before the newest message when the user asks, however small, and only on the first request", async () => {
    const { streamFn, asked } = summarizer("compactor-asked summary");
    const compactor = new PiContextCompactor({ streamFn, model, memory: new PiCompactionMemory(), chat: "compactor-asked", now: () => 0, force: true });
    const request = user("/compact");
    const fitted = await compactor.fit([system, user("Hello"), reply("Hi"), request]);

    expect(asked).toHaveLength(1);
    expect(asked[0]).toContain("[User]: Hello");
    expect(texts(fitted)[1]).toContain("compactor-asked summary");
    expect(fitted.at(-1)).toEqual(request);

    const next = [system, user("Hello"), reply("Hi"), request, reply("Done.")];

    await compactor.fit(next);
    expect(asked).toHaveLength(1);
  });

  it("brings the summary up to date when the conversation fills the window again", async () => {
    const { streamFn, asked } = summarizer("compactor-updated summary");
    const memory = new PiCompactionMemory();
    const older = [user(words(4_000, "first")), reply(words(4_000, "answer"))];
    const body = older.map((message) => message);

    memory.set("compactor-update", { count: 2, fingerprint: PiCompactionMemory.fingerprint(body), summary: "compactor-earlier summary" });

    const compactor = new PiContextCompactor({ streamFn, model, memory, chat: "compactor-update", now: () => 0 });
    const fitted = await compactor.fit([system, ...older, user(words(5_000, "more")), reply(words(5_000, "longer")), user("And now?")]);

    expect(asked[0]).toContain("<previous-summary>\ncompactor-earlier summary\n</previous-summary>");
    expect(asked[0]).toContain(COMPACTION_UPDATE_PROMPT.slice(0, 40));
    expect(texts(fitted)[1]).toContain("compactor-updated summary");
    expect(texts(fitted).at(-1)).toBe("And now?");
  });

  it("sends the request as it is when the summary does not finish", async () => {
    const { streamFn } = summarizer("compactor-cut summary", "length");
    const compactor = new PiContextCompactor({ streamFn, model, memory: new PiCompactionMemory(), chat: "compactor-failed", now: () => 0 });
    const messages = [system, user(words(6_000, "first")), reply(words(6_000, "answer")), user("Next")];

    expect(await compactor.fit(messages)).toEqual(messages);
  });
});
