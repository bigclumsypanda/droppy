import { describe, expect, it } from "vitest";

import type { ChatAssistantMessage } from "@/Application/Chat/Interfaces/ChatAssistantMessage";
import type { ChatToolActivity } from "@/Application/Chat/Interfaces/ChatToolActivity";
import { AssistantTurnRecord } from "@/Views/Models/Chat/Runtime/AssistantTurnRecord";

function tool(overrides: Partial<ChatToolActivity> & Pick<ChatToolActivity, "toolName" | "kind">): ChatToolActivity
{
  return {
    toolCallId: `call-${overrides.toolName}-${Math.random()}`,
    status: "succeeded",
    summary: null,
    detail: null,
    revision: null,
    operationId: null,
    durationMs: 1,
    affectedIds: [],
    ...overrides,
  };
}

function assistant(overrides: Partial<ChatAssistantMessage> = {}): ChatAssistantMessage
{
  return {
    id: "a-1",
    role: "assistant",
    text: "",
    reasoning: "",
    blocks: [],
    status: "complete",
    truncated: false,
    runId: null,
    documentId: "pack-1",
    chatId: "chat-1",
    profileId: null,
    modelId: null,
    tools: [],
    error: null,
    committedOperationIds: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("AssistantTurnRecord", () => {
  it("keeps what Droppy said aloud and what it showed, so the next turn knows the conversation", () => {
    const record = AssistantTurnRecord.describe(assistant({
      tools: [
        tool({ toolName: "say", kind: "read", input: JSON.stringify({ text: "Here is the diagram." }) }),
        tool({ toolName: "show_svg", kind: "read", input: JSON.stringify({ svg: "<svg/>", title: "The water cycle" }) }),
        tool({ toolName: "say", kind: "read", input: JSON.stringify({ text: "What forms clouds?" }) }),
        tool({ toolName: "show_choices", kind: "read", input: JSON.stringify({ question: "Answer?", options: [{ label: "Evaporation" }, { label: "Condensation" }] }) }),
        tool({ toolName: "show_markdown", kind: "read", status: "failed", input: JSON.stringify({ markdown: "x" }) }),
      ],
    }));

    expect(record).toBe([
      "<turn-record>",
      "Droppy's record of this turn (from its tool calls):",
      '- Said aloud: "Here is the diagram. What forms clouds?"',
      '- Shown on the whiteboard: show_svg "The water cycle"; show_choices "Answer?" [Evaporation | Condensation]',
      "- Failed: show_markdown",
      "</turn-record>",
    ].join("\n"));
  });

  it("returns null for a clean text-only turn", () => {
    expect(AssistantTurnRecord.describe(assistant({ text: "Done." }))).toBeNull();
  });

  it("records committed changes, grouped reads, failures with their reason and a user stop", () => {
    const record = AssistantTurnRecord.describe(assistant({
      status: "cancelled",
      tools: [
        tool({ toolName: "read_project_file", kind: "read" }),
        tool({ toolName: "read_project_file", kind: "read" }),
        tool({ toolName: "save_image_from_url", kind: "mutation", summary: "Added smoke (revision 3)" }),
        tool({ toolName: "save_image_from_url", kind: "mutation", status: "failed", summary: "never landed" }),
        tool({ toolName: "save_image_from_url", kind: "mutation", status: "failed", detail: "the link answered:\n 404 Not Found" }),
      ],
    }));

    expect(record).toBe([
      "<turn-record>",
      "Droppy's record of this turn (from its tool calls):",
      "- Changed: Added smoke (revision 3)",
      "- Read: read_project_file ×2",
      "- Failed: save_image_from_url (the link answered: 404 Not Found)",
      "- Failed: save_image_from_url",
      "- The user stopped this turn before it finished; changes already made stay in the document.",
      "</turn-record>",
    ].join("\n"));
  });

  it("explains a failed turn with a bounded single-line error", () => {
    const record = AssistantTurnRecord.describe(assistant({
      status: "error",
      error: { message: "provider\nunavailable", code: "network", requestHeaders: {}, retryable: true },
    }));

    expect(record).toContain("- This turn ended with an error: provider unavailable");
  });
});
