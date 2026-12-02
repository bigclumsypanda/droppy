import { describe, expect, it } from "vitest";

import type { DroppyAgentEvent } from "@/Application/Agents/Types/DroppyAgentEvent";
import { AcpTurnEventHandler } from "@/Views/Models/Chat/Runtime/AcpTurnEventHandler";

function fixture()
{
  const events: DroppyAgentEvent[] = [];

  const handler = new AcpTurnEventHandler({
    base: { agentId: "chat", mode: "chat", contextKey: "acp-chat", turnId: "acp-turn" },
    stepLimit: null,
    profileId: "acp:Claude Code",
    modelId: "Claude Code",
    emit: (event) => events.push(event),
  });

  return { handler, events };
}

describe("AcpTurnEventHandler", () => {
  it("streams the agent's words and thoughts as text and reasoning, and its end as a completed generation", () => {
    const { handler, events } = fixture();

    handler.started();
    handler.handle({ sessionUpdate: "agent_thought_chunk", content: { type: "text", text: "hm" } });
    handler.handle({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Done." } });
    handler.stopped({ stopReason: "end_turn" });

    expect(events.map((event) => event.type)).toEqual(["generation-started", "reasoning-delta", "text-delta", "generation-completed"]);
    expect(handler.finalText).toBe("Done.");
    expect(handler.outcome).toBe("completed");
  });

  it("shows the agent's own tools as tools, and leaves Droppy's tools to Droppy's executor", () => {
    const { handler, events } = fixture();

    handler.handle({ sessionUpdate: "tool_call", toolCallId: "c-1", title: "wc -l package.json", kind: "execute", _meta: { claudeCode: { toolName: "Bash" } } });
    handler.handle({ sessionUpdate: "tool_call", toolCallId: "c-2", title: "say", kind: "other", _meta: { claudeCode: { toolName: "mcp__droppy__say" } } });
    handler.handle({ sessionUpdate: "tool_call_update", toolCallId: "c-1", status: "completed", content: [{ type: "content", content: { type: "text", text: "128" } }] });
    handler.handle({ sessionUpdate: "tool_call_update", toolCallId: "c-2", status: "completed" });

    expect(events.map((event) => event.type)).toEqual(["tool-requested", "tool-execution-started", "tool-result"]);
    expect(events[2]).toMatchObject({ toolName: "Bash", category: "mutation", output: "128" });
  });

  it("tells a stopped turn as cancelled and a refusal as an error", () => {
    const cancelled = fixture();
    cancelled.handler.stopped({ stopReason: "cancelled" });

    expect(cancelled.events.map((event) => event.type)).toEqual(["cancelled"]);

    const refused = fixture();
    refused.handler.stopped({ stopReason: "refusal" });

    expect(refused.handler.outcome).toBe("error");
    expect(refused.events.map((event) => event.type)).toEqual(["provider-error"]);
  });
});
