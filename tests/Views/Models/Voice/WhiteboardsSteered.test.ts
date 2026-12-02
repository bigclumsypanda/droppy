import type { ThreadMessage } from "@assistant-ui/react";
import { describe, expect, it } from "vitest";

import { NOTICE_METADATA } from "@/Views/Models/Chat/AssistantUi/Config/DocumentChatMetadataConfig";
import { DocumentChatSteeredPart } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatSteeredPart";
import { Whiteboards } from "@/Views/Models/Voice/Whiteboards";

function say(id: string, text: string): unknown
{
  return { type: "tool-call", toolCallId: id, toolName: "say", args: { text }, result: { ok: true } };
}

describe("Whiteboards with messages that came during a turn", () => {
  it("heads what follows a message said in the middle of an answer with that message", () => {
    const messages = [
      { id: "u-steer", role: "user", content: [{ type: "text", text: "Open the menu" }] },
      {
        id: "a-steer",
        role: "assistant",
        content: [say("s1", "Opening it."), DocumentChatSteeredPart.toPart({ id: "q1", text: "No, the other one", notice: false }), say("s2", "The other one, then.")],
      },
    ] as unknown as ThreadMessage[];

    const whiteboard = Whiteboards.of(messages, false).at(-1);

    expect(whiteboard?.request).toBe("No, the other one");
    expect(whiteboard?.lines.map((line) => line.text)).toEqual(["The other one, then."]);
  });

  it("never heads a whiteboard with news for the agent, mid-answer or as a message of its own", () => {
    const messages = [
      { id: "u-news", role: "user", content: [{ type: "text", text: "Build it" }] },
      { id: "a-news", role: "assistant", content: [say("n1", "Building."), DocumentChatSteeredPart.toPart({ id: "q2", text: "[Background job 1 ended after 3 s] pnpm build", notice: true })] },
      { id: "u-news-2", role: "user", content: [{ type: "text", text: "[Reminder you set 5 s ago] look" }], metadata: NOTICE_METADATA },
      { id: "a-news-2", role: "assistant", content: [say("n2", "Done.")] },
    ] as unknown as ThreadMessage[];

    const whiteboard = Whiteboards.of(messages, false).at(-1);

    expect(whiteboard?.request).toBe("Build it");
  });
});
