import { describe, expect, it } from "vitest";

import { WORK_UNHEARD } from "@/Application/Agents/Config/TurnContinuationConfig";
import type { DroppyAgentEvent } from "@/Application/Agents/Types/DroppyAgentEvent";
import { WorkTurn } from "@/Views/Models/Chat/Runtime/WorkTurn";

function requested(toolName: string): DroppyAgentEvent
{
  return {
    type: "tool-requested",
    toolName,
    toolCallId: `work-${toolName}`,
    stepNumber: 1,
    agentId: "agent",
    mode: "chat",
    contextKey: "work-turn",
    turnId: "work-turn",
  } as unknown as DroppyAgentEvent;
}

describe("WorkTurn", () => {
  it("tells an agent that worked and then only wrote its answer that it went unheard", () => {
    const turn = new WorkTurn();

    turn.heard(requested("run_command"));

    expect(turn.unheard()).toBe(WORK_UNHEARD);
  });

  it("tells nothing once the agent has spoken since its work, so the answer is not said twice", () => {
    const turn = new WorkTurn();

    turn.heard(requested("read_file"));
    turn.heard(requested("say"));

    expect(turn.unheard()).toBeNull();

    turn.heard(requested("run_command"));

    expect(turn.unheard()).toBe(WORK_UNHEARD);
  });

  it("tells nothing to a turn that only talked and showed", () => {
    const turn = new WorkTurn();

    turn.heard(requested("show_markdown"));

    expect(turn.unheard()).toBeNull();
  });
});
