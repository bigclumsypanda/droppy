import type { ThreadAssistantMessage, ThreadUserMessage } from "@assistant-ui/react";
import { describe, expect, it } from "vitest";

import { ChatAssistantBlockCodec } from "@/Application/Chat/Persistence/ChatAssistantBlockCodec";
import { ChatUserEnvelopeCodec } from "@/Application/Chat/Persistence/ChatUserEnvelopeCodec";
import { NOTICE_METADATA } from "@/Views/Models/Chat/AssistantUi/Config/DocumentChatMetadataConfig";
import { DocumentChatRunAccumulator } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatRunAccumulator";
import { DocumentChatTranscriptMapper } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatTranscriptMapper";

const IDENTITY = { documentId: "doc-steer", chatId: "chat-steer", profileId: "p", modelId: "m" };
const BASE = { agentId: "agent", mode: "chat" as const, contextKey: "k", turnId: "t" };

describe("messages that came during a turn, kept with it", () => {
  it("are folded where they came, kept as blocks and read back as the same parts", () => {
    const accumulator = new DocumentChatRunAccumulator(IDENTITY);
    accumulator.apply({ ...BASE, type: "text-delta", stepNumber: 1, delta: "Before." });
    const result = accumulator.apply({ ...BASE, type: "steered", messages: [{ id: "q-1", prompt: "And this", text: "And this", images: [], notice: false }] });

    expect(result.content?.map((part) => part.type)).toEqual(["text", "data"]);

    const message = {
      id: "a-steer",
      role: "assistant",
      content: result.content,
      status: { type: "complete", reason: "stop" },
      metadata: { custom: {} },
      createdAt: new Date(0),
    } as unknown as ThreadAssistantMessage;

    const persisted = DocumentChatTranscriptMapper.toPersistedAssistant(message, IDENTITY);

    expect(persisted.blocks.map((block) => block.type)).toEqual(["text", "steered"]);
    expect(ChatAssistantBlockCodec.sanitize(ChatAssistantBlockCodec.encode(persisted.blocks))).toEqual(persisted.blocks);

    const thread = DocumentChatTranscriptMapper.toThreadMessage({ ...persisted, blocks: persisted.blocks });

    expect(thread.content.at(-1)).toMatchObject({ type: "data", data: { text: "And this", notice: false } });
  });

  it("keep news marked as news through a user message's record", () => {
    const user = {
      id: "u-notice",
      role: "user",
      content: [{ type: "text", text: "[Reminder] look" }],
      attachments: [],
      metadata: NOTICE_METADATA,
      createdAt: new Date(0),
    } as unknown as ThreadUserMessage;

    const persisted = DocumentChatTranscriptMapper.toPersistedUser(user);

    expect(persisted.notice).toBe(true);
    expect(ChatUserEnvelopeCodec.parse(JSON.stringify({ v: 1, text: persisted.text, attachments: [], notice: true })).notice).toBe(true);
    expect(ChatUserEnvelopeCodec.parse(JSON.stringify({ v: 1, text: "typed", attachments: [] })).notice).toBe(false);
  });
});
