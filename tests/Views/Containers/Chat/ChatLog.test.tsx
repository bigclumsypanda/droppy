// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";

import type { ChatAssistantMessage } from "@/Application/Chat/Interfaces/ChatAssistantMessage";
import type { ChatToolActivity } from "@/Application/Chat/Interfaces/ChatToolActivity";
import type { ChatUserMessage } from "@/Application/Chat/Interfaces/ChatUserMessage";
import { DocumentChatTranscriptMapper } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatTranscriptMapper";
import { ChatLogTimeline } from "@/Views/Models/Chat/Log/ChatLogTimeline";
import { I18nInitializer } from "@/Views/Translations";

const thread = vi.hoisted(() => ({ messages: [] as unknown[] }));

vi.mock("@assistant-ui/react", async (original) => ({
  ...await original<typeof import("@assistant-ui/react")>(),
  useAuiState: (select: (state: { readonly thread: { readonly messages: readonly unknown[] } }) => unknown) => select({ thread: { messages: thread.messages } }),
}));

const { ChatLog } = await import("@/Views/Containers/Chat/ChatLog");

function tool(toolCallId: string, toolName: string, extra: Partial<ChatToolActivity> = {}): ChatToolActivity
{
  return {
    toolCallId,
    toolName,
    kind: "read",
    status: "succeeded",
    input: "{}",
    output: null,
    summary: null,
    detail: null,
    revision: null,
    operationId: null,
    durationMs: 1200,
    affectedIds: [],
    ...extra,
  };
}

const SAY = tool("log-call-say", "say", { input: JSON.stringify({ lines: [{ curious: "Looking at the log file now." }] }) });
const READ = tool("log-call-read", "read_file", { input: '{"path":"notes.md"}', output: "first line" });
const RUN = tool("log-call-run", "run_command", { status: "failed", detail: "exit code 2" });
const SECOND_SAY = tool("log-call-say-2", "say", { input: JSON.stringify({ lines: [{ happy: "Found it." }] }) });
const LAST_READ = tool("log-call-read-2", "read_file");

function assistant(): ChatAssistantMessage
{
  return {
    id: "log-assistant-1",
    role: "assistant",
    text: "All set.",
    reasoning: "Think first.",
    blocks: [
      { type: "reasoning", id: "r", text: "Think first." },
      { type: "tool", id: "a", toolCallId: SAY.toolCallId },
      { type: "tool", id: "b", toolCallId: READ.toolCallId },
      { type: "tool", id: "c", toolCallId: RUN.toolCallId },
      { type: "steered", id: "s", text: "also check the tests", notice: false },
      { type: "tool", id: "d", toolCallId: SECOND_SAY.toolCallId },
      { type: "tool", id: "e", toolCallId: LAST_READ.toolCallId },
      { type: "text", id: "t", text: "All set." },
    ],
    status: "error",
    truncated: false,
    runId: null,
    documentId: "home",
    chatId: "log-chat",
    profileId: "log-profile",
    modelId: "log-model-7",
    tools: [SAY, READ, RUN, SECOND_SAY, LAST_READ],
    error: { message: "API error (503): overloaded", requestHeaders: {}, code: "network", retryable: true },
    committedOperationIds: [],
    usage: { inputTokens: 1200, outputTokens: 34, totalTokens: 1234 },
    createdAt: "2026-12-05T10:00:01.000Z",
    updatedAt: "2026-12-05T10:00:02.000Z",
  };
}

function user(extra: Partial<ChatUserMessage> = {}): ChatUserMessage
{
  return {
    id: "log-user-1",
    role: "user",
    text: "Read my notes",
    attachments: [{
      id: "log-att-1",
      name: "screen.png",
      mediaType: "image/png",
      sizeBytes: 10,
      width: 4,
      height: 4,
      thumbnailDataUrl: "data:image/png;base64,AAAA",
      modelDataUrl: null,
      status: "ready",
      errorCode: null,
    }],
    createdAt: "2026-12-05T10:00:00.000Z",
    ...extra,
  };
}

describe("ChatLogTimeline", () => {
  it("groups calls in a row, keeps each say apart and breaks a group at anything else", () => {
    const items = ChatLogTimeline.items(assistant());

    expect(items.map((item) => item.kind)).toEqual(["reasoning", "say", "tools", "steered", "say", "tools", "text"]);
    expect(items[2]?.kind === "tools" && items[2].tools.map((call) => call.toolName)).toEqual(["read_file", "run_command"]);
    expect(items[1]?.kind === "say" && items[1].lines.map((line) => [line.emotion, line.text])).toEqual([["curious", "Looking at the log file now."]]);
  });

  it("keeps item keys stable while the turn streams on", () => {
    const first = ChatLogTimeline.items(assistant()).map((item) => item.id);
    const again = ChatLogTimeline.items(assistant()).map((item) => item.id);

    expect(again).toEqual(first);
  });
});

describe("ChatLog", () => {
  beforeAll(() => {
    I18nInitializer.setup("en");
  });

  it("shows the prompt with its picture, what was said, the grouped calls, the answer and how the turn ended", () => {
    const onOpenImage = vi.fn();

    thread.messages = [DocumentChatTranscriptMapper.toThreadMessage(user()), DocumentChatTranscriptMapper.toThreadMessage(assistant())];
    render(<ChatLog onOpenImage={onOpenImage} />);

    const prompt = screen.getByTestId("chat-log-user");

    expect(within(prompt).getByText("Read my notes")).toBeTruthy();
    fireEvent.click(within(prompt).getByRole("button", { name: "Open screen.png" }));
    expect(onOpenImage).toHaveBeenCalledWith(expect.objectContaining({ id: "log-att-1" }));

    expect(screen.getAllByTestId("chat-log-say").map((said) => said.textContent)).toEqual(["curiousLooking at the log file now.Input", "happyFound it.Input"]);
    expect(screen.getByTestId("chat-log-steered").textContent).toContain("also check the tests");
    expect(screen.getByText("All set.")).toBeTruthy();

    const assistantEntry = screen.getByTestId("chat-log-assistant");

    expect(assistantEntry.dataset.status).toBe("error");
    expect(within(assistantEntry).getByText("Failed")).toBeTruthy();
    expect(within(assistantEntry).getByText("log-model-7")).toBeTruthy();
    expect(screen.getByTestId("chat-log-error").textContent).toBe("API error (503): overloaded");

    const groups = screen.getAllByTestId("chat-log-tools");

    expect(within(groups[0]!).getByText("2 tool calls")).toBeTruthy();
    expect(within(groups[0]!).getByText("read_file, run_command")).toBeTruthy();

    fireEvent.click(within(groups[0]!).getByText("2 tool calls"));
    fireEvent.click(within(groups[0]!).getByText("run_command", { selector: "code" }));

    expect(within(groups[0]!).getByText("exit code 2")).toBeTruthy();
  });

  it("shows news for Droppy apart from the user's words", () => {
    thread.messages = [DocumentChatTranscriptMapper.toThreadMessage(user({ id: "log-news-1", text: "[Job 3 ended]", attachments: [], notice: true }))];
    render(<ChatLog onOpenImage={vi.fn()} />);

    expect(screen.getByTestId("chat-log-notice").textContent).toContain("[Job 3 ended]");
    expect(screen.queryByTestId("chat-log-user")).toBeNull();
  });
});
