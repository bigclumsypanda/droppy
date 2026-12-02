import { describe, expect, it } from "vitest";

import { GAVE_WAY } from "@/Application/Agents/Config/ToolLaneConfig";
import type { DroppyBoundTool } from "@/Application/Agents/Interfaces/DroppyBoundTool";
import { ToolLane } from "@/Application/Agents/Models/ToolLane";
import { AgentToolValidation } from "@/Application/Agents/Tools/AgentToolValidation";
import { DroppyToolExecutorFactory } from "@/Application/Agents/Tools/DroppyToolExecutorFactory";
import type { DroppyToolHandler } from "@/Application/Agents/Types/DroppyToolHandler";

const CONTEXT_KEY = "project:p-lane/chat:c-lane";

function waitingTool(handle: DroppyToolHandler): readonly DroppyBoundTool[]
{
  const definition = AgentToolValidation.defineTool({ name: "screen_wait", description: "Waits.", inputSchema: AgentToolValidation.objectSchema({}), validateFields: () => null });

  return [{ ...definition, kind: "read", handle }];
}

function executor(handle: DroppyToolHandler, lane: ToolLane, runSignal?: AbortSignal)
{
  return DroppyToolExecutorFactory.create(waitingTool(handle), {
    contextKey: CONTEXT_KEY,
    ...(runSignal === undefined ? {} : { signal: runSignal }),
    lane,
    isCurrent: () => true,
    getStepNumber: () => 1,
    emit: () => {},
    createBase: () => ({ agentId: "agent", mode: "chat", contextKey: CONTEXT_KEY, turnId: "turn-lane" }),
  });
}

/** Waits until its signal aborts, then answers as such a tool does: refused, or by throwing the abort. */
function waits(answer: "refuse" | "throw", heard: boolean[]): DroppyToolHandler
{
  return (_input, context) =>
    new Promise((resolve, reject) => {
      context.signal?.addEventListener("abort", () => {
        heard.push(context.interrupted?.() === true);

        if (answer === "refuse") {
          resolve({ ok: false, error: "NOT DONE: the wait was stopped" });
        } else {
          reject(new DOMException("stopped", "AbortError"));
        }
      });
    });
}

describe("DroppyToolExecutorFactory giving way", () => {
  it.each(["refuse", "throw"] as const)("answers a call that gave way to the user as done, never failed (%s)", async (answer) => {
    const lane = new ToolLane();
    const heard: boolean[] = [];
    const pending = executor(waits(answer, heard), lane).execute("screen_wait", {}, "call-lane");

    await Promise.resolve();
    lane.yield("waiting");

    const outcome = await pending;

    expect(heard).toEqual([true]);
    expect(outcome.ok).toBe(true);
    expect(outcome.ok && outcome.summary?.startsWith(GAVE_WAY)).toBe(true);
    expect(lane.busy).toBe(false);
  });

  it("still ends a call the run's stop ends as an abort", async () => {
    const lane = new ToolLane();
    const run = new AbortController();
    const pending = executor(waits("throw", []), lane, run.signal).execute("screen_wait", {}, "call-stop", run.signal);

    await Promise.resolve();
    run.abort();

    await expect(pending).rejects.toThrow();
  });

  it("does not start a call of a kind that gives way while a message waits, even one that never listens", async () => {
    const lane = new ToolLane();
    let ran = 0;

    lane.yield("waiting");

    const outcome = await executor(() => {
      ran += 1;

      return Promise.resolve({ ok: true as const, summary: "waited" });
    }, lane).execute("screen_wait", {}, "call-held");

    expect(ran).toBe(0);
    expect(outcome).toEqual({ ok: true, summary: GAVE_WAY });
  });
});
