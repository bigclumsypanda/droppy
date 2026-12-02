import { describe, expect, it } from "vitest";

import { ChatPromptHistory } from "@/Application/Chat/Messages/ChatPromptHistory";
import type { ChatMessageRecord } from "@/Application/Persistence/Interfaces/ChatMessageRecord";

const user = (sessionId: string, text: string, at: string): ChatMessageRecord => ({
  id: `${sessionId}-${at}`,
  sessionId,
  role: "user",
  content: JSON.stringify({ v: 1, text, attachments: [] }),
  createdAt: at,
});

describe("ChatPromptHistory", () => {
  it("recalls the chat's own requests first, then the project's other chats', each once", async () => {
    const stored = [
      user("prompt-other", "draw a cat", "2026-11-29T10:05:00Z"),
      user("prompt-own", "make it blue", "2026-11-29T10:04:00Z"),
      user("prompt-other", "make it blue", "2026-11-29T10:03:00Z"),
      user("prompt-own", "draw a fox", "2026-11-29T10:02:00Z"),
    ];

    const recalled = await ChatPromptHistory.load({ listUserMessages: () => Promise.resolve(stored) }, { projectId: "p", chatId: "prompt-own", limit: 10 });

    expect(recalled).toEqual(["make it blue", "draw a fox", "draw a cat"]);
  });

  it("leaves pictures out and what Droppy sent itself", async () => {
    const stored = [
      user("prompt-pic", "what is on :attachment[Image #1]{name=att-1} here?", "2026-11-29T10:05:00Z"),
      user("prompt-pic", "[Background job job1 ended after 3 s] npm test", "2026-11-29T10:04:00Z"),
      user("prompt-pic", ":attachment[Image #2]{name=att-2}", "2026-11-29T10:03:00Z"),
      user("prompt-pic", "ask :file[notes.md]{name=f-1} again", "2026-11-29T10:02:00Z"),
    ];

    const recalled = await ChatPromptHistory.load({ listUserMessages: () => Promise.resolve(stored) }, { projectId: "p", chatId: "prompt-pic", limit: 10 });

    expect(recalled).toEqual(["what is on here?", "ask :file[notes.md]{name=f-1} again"]);
  });

  it("recalls what the user said while Droppy worked, newest first, and never news for it", async () => {
    const answer: ChatMessageRecord = {
      id: "prompt-steer-answer",
      sessionId: "prompt-steer",
      role: "assistant",
      content: JSON.stringify({
        v: 1,
        blocks: [
          { type: "steered", id: "s1", text: "and the logs", notice: false },
          { type: "steered", id: "s2", text: "[Reminder you set 5 s ago] kettle", notice: true },
          { type: "steered", id: "s3", text: "use the other folder", notice: false },
        ],
      }),
      createdAt: "2026-11-29T10:06:00Z",
    };

    const stored = [answer, user("prompt-steer", "build it", "2026-11-29T10:05:00Z"), {
      ...user("prompt-steer", "[Reminder] tea", "2026-11-29T10:04:00Z"),
      content: JSON.stringify({ v: 1, text: "tea", attachments: [], notice: true }),
    }];

    const recalled = await ChatPromptHistory.load({ listUserMessages: () => Promise.resolve(stored) }, { projectId: "p", chatId: "prompt-steer", limit: 10 });

    expect(recalled).toEqual(["use the other folder", "and the logs", "build it"]);
  });
});
