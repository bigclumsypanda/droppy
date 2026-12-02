import { describe, expect, it } from "vitest";

import type { AgentProjectResources } from "@/Application/Agents/Interfaces/AgentProjectResources";
import type { AgentTurnReplay } from "@/Application/Agents/Interfaces/AgentTurnReplay";
import type { ChatAgentConfig } from "@/Application/Agents/Interfaces/ChatAgentConfig";
import type { ChatAssistantMessage } from "@/Application/Chat/Interfaces/ChatAssistantMessage";
import type { ChatMessage } from "@/Application/Chat/Types/ChatMessage";
import { PiPromptBuilder } from "@/Views/Models/Chat/Runtime/PiPromptBuilder";

const CONFIG: ChatAgentConfig = {
  mode: "chat",
  agentId: "droppy-agent",
  instructions: "BASE INSTRUCTIONS",
  stepLimit: 50,
};

function projectResources(overrides: Partial<AgentProjectResources> = {}): AgentProjectResources
{
  return {
    description: "",
    instructions: "PROJECT GUIDANCE",
    skills: [{ name: "icon-design", description: "Designs icons." }],
    loadSkill: () => Promise.resolve(null),
    readSkillResource: () => Promise.resolve(null),
    ...overrides,
  };
}

function userMessage(text: string): ChatMessage
{
  return { id: `u-${text}`, role: "user", text, attachments: [], createdAt: "2026-01-01T00:00:00.000Z" };
}

describe("PiPromptBuilder", () => {
  it("assembles instructions, project instructions and the skill catalog in order, with no pack rules", () => {
    const prompt = PiPromptBuilder.systemPrompt(CONFIG, projectResources(), {});

    expect(prompt).toContain("BASE INSTRUCTIONS");
    expect(prompt).not.toContain("# Frames");
    expect(prompt).toContain("PROJECT GUIDANCE");
    expect(prompt).toContain("- icon-design: Designs icons.");
    expect(prompt.indexOf("BASE INSTRUCTIONS")).toBeLessThan(prompt.indexOf("PROJECT GUIDANCE"));
    expect(prompt.indexOf("PROJECT GUIDANCE")).toBeLessThan(prompt.indexOf("# Skills"));
  });

  it("tells the agent where it works, before the folder's instructions", () => {
    const prompt = PiPromptBuilder.systemPrompt(CONFIG, projectResources({ description: "# Workspace\nFolder: /home/user/site" }), {});

    expect(prompt).toContain("# Workspace\nFolder: /home/user/site");
    expect(prompt.indexOf("# Workspace")).toBeLessThan(prompt.indexOf("PROJECT GUIDANCE"));
    expect(PiPromptBuilder.systemPrompt(CONFIG, projectResources(), {})).not.toContain("# Workspace");
  });

  it("is only the role for a project without instructions or skills", () => {
    expect(PiPromptBuilder.systemPrompt(CONFIG, null, {})).toBe("BASE INSTRUCTIONS");
  });

  it("names the sections in a fixed order after the role", () => {
    const names = Object.keys(PiPromptBuilder.systemSections(CONFIG, projectResources(), {
      projectFiles: true,
      chatAttachments: true,
      inquiries: true,
      experimentInstructions: ["# Probe guidance"],
    }));

    expect(names).toEqual(["droppy-instructions", "project-files", "chat-attachments", "project-instructions", "skills", "experiments", "asking-the-user"]);
  });

  it("closes with the user's own instructions, and leaves them out when there are none", () => {
    const sections = PiPromptBuilder.systemSections(CONFIG, projectResources(), { inquiries: true, userInstructions: "  Call me Sam.  " });

    expect(Object.keys(sections).at(-1)).toBe("user-instructions");
    expect(sections["user-instructions"]).toBe("# User instructions\nCall me Sam.");
    expect(Object.keys(PiPromptBuilder.systemSections(CONFIG, null, { userInstructions: "   " }))).toEqual(["droppy-instructions"]);
  });

  it("replays non-empty transcript messages with human-readable mentions", () => {
    const history = PiPromptBuilder.history([userMessage("make it blue"), userMessage("   "), userMessage("use :layer[Hero / Door]{name=frame-a::door}")]);

    expect(history).toEqual([
      { role: "user", text: "make it blue" },
      { role: "user", text: "use @Hero / Door" },
    ]);
  });

  it("keeps tool-only and stopped assistant turns visible through their turn record", () => {
    const stopped: ChatMessage = {
      id: "a-1",
      role: "assistant",
      text: "",
      reasoning: "",
      blocks: [],
      status: "cancelled",
      truncated: false,
      runId: null,
      documentId: "pack-1",
      chatId: "chat-1",
      profileId: null,
      modelId: null,
      tools: [{
        toolCallId: "c-1",
        toolName: "save_image_from_url",
        kind: "mutation",
        status: "succeeded",
        summary: "Added smoke",
        detail: null,
        revision: 3,
        operationId: "op-1",
        durationMs: 5,
        affectedIds: ["smoke"],
      }],
      error: null,
      committedOperationIds: ["op-1"],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };

    const history = PiPromptBuilder.history([userMessage("add smoke"), stopped, userMessage("why did you stop?")]);

    expect(history).toHaveLength(3);
    const record = history[1];

    expect(record?.role).toBe("assistant");
    expect(record?.role === "assistant" ? record.text : "").toContain("Changed: Added smoke");
    expect(record?.role === "assistant" ? record.text : "").toContain("The user stopped this turn");
    expect(PiPromptBuilder.history([userMessage("add smoke"), stopped])).toEqual(history.slice(0, 2));
  });
});

function user(id: string, text: string): ChatMessage
{
  return { id, role: "user", text, attachments: [], createdAt: "2026-01-01T00:00:00.000Z" };
}

function assistant(id: string, text: string, changed: string | null): ChatAssistantMessage
{
  const tools = changed === null ? [] : [{
    toolCallId: `${id}-call`,
    toolName: "save_image_from_url",
    kind: "mutation" as const,
    status: "succeeded" as const,
    summary: changed,
    detail: null,
    revision: null,
    operationId: null,
    durationMs: 1,
    affectedIds: [],
  }];

  return {
    id,
    role: "assistant",
    text,
    reasoning: "",
    blocks: [],
    status: "complete",
    truncated: false,
    runId: null,
    documentId: "pack-1",
    chatId: "chat-1",
    profileId: null,
    modelId: null,
    tools,
    error: null,
    committedOperationIds: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

it("replays a turn kept whole as the model saw it instead of its words and record", () => {
  const replay = {
    messages: [
      { role: "user", content: [{ type: "text", text: "<turn-context>…</turn-context>\n\nWrite a verse" }], timestamp: 1 },
      { role: "assistant", content: [{ type: "toolCall", id: "c1", name: "read_layers", arguments: {} }], stopReason: "toolUse", timestamp: 2 },
      { role: "toolResult", toolCallId: "c1", toolName: "read_layers", content: [{ type: "text", text: "layers…" }], isError: false, timestamp: 3 },
      { role: "assistant", content: [{ type: "text", text: "Cabin drawn." }], stopReason: "stop", timestamp: 4 },
    ],
  };

  const thread: ChatMessage[] = [user("u1", "Draw a cabin"), { ...assistant("a1", "Cabin drawn.", "Added cabin"), replay }];

  expect(PiPromptBuilder.history(thread, new Set(["a1"]))).toEqual([{ role: "turn", replay }]);
  expect(PiPromptBuilder.history(thread).map((entry) => entry.role)).toEqual(["user", "assistant"]);
});

function turn(id: string, messages: Record<string, unknown>[], extra: Partial<AgentTurnReplay> = {}): ChatAssistantMessage
{
  return { ...assistant(id, "Done.", null), replay: { messages, ...extra } };
}

const ASK = { role: "user", content: [{ type: "text", text: "Go on" }], timestamp: 1 };
const REASONED = { role: "assistant", content: [{ type: "thinking", thinking: "", thinkingSignature: "sig" }, { type: "text", text: "Done." }], stopReason: "stop", timestamp: 2 };
const SKILLS_ON = { role: "system", content: "", sections: { skills: "# Skills\n- icon-design" }, timestamp: 0 };

it("hands the planner the opening message a turn kept and every system update since, and sends a worded turn's update before it", () => {
  const leading = { role: "system", content: "", sections: { "droppy-instructions": "Be brief" }, timestamp: 0 };
  const thread: ChatMessage[] = [user("u1", "Start"), turn("a1", [ASK, REASONED], { leading }), user("u2", "More"), turn("a2", [SKILLS_ON, ASK, REASONED])];

  expect(PiPromptBuilder.conversationSystem(thread)).toEqual({ leading, updates: [SKILLS_ON] });
  expect(PiPromptBuilder.history(thread, new Set(["a1"])).map((entry) => entry.role)).toEqual(["turn", "system", "user", "assistant"]);
});

it("leaves out the reasoning of kept turns signed while fewer earlier turns went as words, from the oldest end", () => {
  const thread: ChatMessage[] = [
    user("u1", "One"),
    turn("a1", [ASK, REASONED], { droppedTurns: 0 }),
    user("u2", "Two"),
    turn("a2", [ASK, REASONED], { droppedTurns: 0 }),
    user("u3", "Three"),
    turn("a3", [ASK, REASONED], { droppedTurns: 1 }),
  ];

  const history = PiPromptBuilder.history(thread, new Set(["a2", "a3"]));
  const reasoning = history.map((entry) => entry.role === "turn" ? JSON.stringify(entry.replay.messages).includes("thinking") : null);

  expect(reasoning).toEqual([null, null, false, true]);
});
