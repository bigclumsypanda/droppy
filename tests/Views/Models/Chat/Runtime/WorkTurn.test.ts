import { describe, expect, it } from "vitest";

import { WORK_NUDGE, WORK_UNHEARD } from "@/Application/Agents/Config/TurnContinuationConfig";
import { PiRunTracker } from "@/Application/Agents/Pi/Models/PiRunTracker";
import { WorkTurn } from "@/Views/Models/Chat/Runtime/WorkTurn";

const requested = (toolName: string) => ({ type: "tool-requested", toolName }) as never;

describe("WorkTurn", () => {
  it("reminds an agent that worked to make its move, once in a row", () => {
    const turn = new WorkTurn();

    expect(turn.goesOn()).toBeNull();

    turn.heard(requested("screen_act"));

    expect(turn.goesOn()).toBe(WORK_NUDGE);
    expect(turn.goesOn()).toBeNull();

    turn.heard(requested("screen_point"));

    expect(turn.goesOn()).toBe(WORK_NUDGE);
  });

  it("tells an agent that worked and wrote only text that it went unheard, and a turn that only talked nothing", () => {
    const turn = new WorkTurn();

    turn.heard(requested("say"));

    expect(turn.unheard()).toBeNull();

    turn.heard(requested("read_file"));

    expect(turn.unheard()).toBe(WORK_UNHEARD);
  });

  it("lets text after the reminder end the turn: the agent has just spoken, so it is a done or its answer again", () => {
    const turn = new WorkTurn();

    turn.heard(requested("run_command"));

    expect(turn.goesOn()).toBe(WORK_NUDGE);
    expect(turn.unheard()).toBeNull();

    turn.heard(requested("screen_keys"));

    expect(turn.unheard()).toBe(WORK_UNHEARD);
  });

  it("never reminds a turn that only talked", () => {
    const turn = new WorkTurn();

    turn.heard(requested("say"));
    turn.heard(requested("show_markdown"));
    turn.heard(requested("ask_question"));

    expect(turn.goesOn()).toBeNull();
  });

  it("allows Pi to follow a speech-only step with a promised action even before any work", () => {
    const turn = new WorkTurn();

    turn.heard(requested("show_file"));
    turn.heard(requested("say"));

    expect(turn.goesOn(true)).toBe(WORK_NUDGE);
    expect(turn.goesOn(true)).toBeNull();
    expect(turn.unheard()).toBeNull();
  });
});

describe("PiRunTracker step budget", () => {
  it("has none unless one is asked for", () => {
    expect(PiRunTracker.clampStepLimit(undefined)).toBe(Number.POSITIVE_INFINITY);
    expect(PiRunTracker.clampStepLimit(500)).toBe(500);
    expect(PiRunTracker.clampStepLimit(0)).toBe(1);
  });
});
