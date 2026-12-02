import { describe, expect, it, vi } from "vitest";

import { DroppyToolExecutorFactory } from "@/Application/Agents/Tools/DroppyToolExecutorFactory";
import type { DroppyAgentEvent } from "@/Application/Agents/Types/DroppyAgentEvent";

describe("DroppyToolExecutorFactory with tools switched off", () => {
  it("refuses a switched-off tool before it is requested and never runs it; others run, and a switch read live applies at once", async () => {
    const handle = vi.fn(() => Promise.resolve({ ok: true as const, summary: "done" }));
    const events: DroppyAgentEvent[] = [];
    const off = new Set(["run_command"]);
    const tool = (name: string) => ({ name, kind: "read" as const, description: name, inputSchema: { type: "object", properties: {} }, validate: () => ({ ok: true as const }), handle });

    const executor = DroppyToolExecutorFactory.create([tool("run_command"), tool("read_file")] as never, {
      contextKey: "switches",
      isCurrent: () => true,
      isDisabled: (name) => off.has(name),
      getStepNumber: () => 1,
      emit: (event) => events.push(event),
      createBase: () => ({ agentId: "chat", mode: "chat", contextKey: "switches", turnId: "t1" }),
    });

    const refused = await executor.execute("run_command", {}, "call-1");

    expect(refused).toMatchObject({ ok: false });
    expect((refused as { error: string }).error).toContain("not available here (the user switched it off");
    expect(handle).not.toHaveBeenCalled();
    expect(events.map((event) => event.type)).toEqual(["tool-validation-failed"]);

    off.clear();
    await executor.execute("run_command", {}, "call-2");

    expect(handle).toHaveBeenCalledTimes(1);
  });
});
