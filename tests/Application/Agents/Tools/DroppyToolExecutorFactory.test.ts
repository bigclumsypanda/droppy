import { describe, expect, it } from "vitest";

import type { DroppyBoundTool } from "@/Application/Agents/Interfaces/DroppyBoundTool";
import { AgentToolValidation } from "@/Application/Agents/Tools/AgentToolValidation";
import { DroppyToolExecutorFactory } from "@/Application/Agents/Tools/DroppyToolExecutorFactory";
import type { DroppyToolHandler } from "@/Application/Agents/Types/DroppyToolHandler";

const CONTEXT_KEY = "project:p1/pack:k1/chat:c1";

function writingTool(handle: DroppyToolHandler): readonly DroppyBoundTool[]
{
  const definition = AgentToolValidation.defineTool({ name: "save_image_from_url", description: "Probe.", inputSchema: AgentToolValidation.objectSchema({}), validateFields: () => null });

  return [{ ...definition, handle }];
}

function harness(currentRevision: number)
{
  const captured: Record<string, unknown>[] = [];

  const handler: DroppyToolHandler = (input) => {
    captured.push(input);

    return Promise.resolve({
      ok: true as const,
      summary: "created",
      previousRevision: currentRevision,
      revision: currentRevision + 1,
    });
  };

  const definitions = writingTool(handler);

  const executor = DroppyToolExecutorFactory.create(definitions, {
    contextKey: CONTEXT_KEY,
    isCurrent: () => true,
    getStepNumber: () => 1,
    currentRevision: () => currentRevision,
    emit: () => {},
    createBase: () => ({ agentId: "agent", mode: "chat", contextKey: CONTEXT_KEY, turnId: "turn" }),
  });

  return { executor, captured };
}

describe("DroppyToolExecutorFactory mutation identity", () => {
  it("fills a missing operationId and baseRevision", async () => {
    const { executor, captured } = harness(7);
    const outcome = await executor.execute("save_image_from_url", { name: "Sun" }, "call-1");

    expect(outcome.ok).toBe(true);
    expect(captured[0]!["baseRevision"]).toBe(7);
    expect(captured[0]!["operationId"]).toMatch(/^op-[0-9a-f]{8}$/);
  });

  it("respects an explicitly supplied operationId and baseRevision", async () => {
    const { executor, captured } = harness(7);

    await executor.execute("save_image_from_url", { name: "Sun", operationId: "explicit", baseRevision: 3 }, "call-2");

    expect(captured[0]!["operationId"]).toBe("explicit");
    expect(captured[0]!["baseRevision"]).toBe(3);
  });
});

describe("DroppyToolExecutorFactory embedded images", () => {
  const png = `data:image/png;base64,${"iVBORw0KGgo".repeat(40)}`;

  function imageHarness()
  {
    const captured: Record<string, unknown>[] = [];

    const handler: DroppyToolHandler = (input) => {
      captured.push(input);

      return Promise.resolve({ ok: true as const, summary: "read", data: { svg: `<image href="${png}"/>` } });
    };

    const definitions = writingTool(handler);

    const executor = DroppyToolExecutorFactory.create(definitions, {
      contextKey: CONTEXT_KEY,
      isCurrent: () => true,
      getStepNumber: () => 1,
      currentRevision: () => 1,
      emit: () => {},
      createBase: () => ({ agentId: "agent", mode: "chat", contextKey: CONTEXT_KEY, turnId: "turn" }),
    });

    return { executor, captured };
  }

  it("shows the model tokens and hands handlers the real bitmap", async () => {
    const { executor, captured } = imageHarness();
    const first = await executor.execute("save_image_from_url", { name: "Photo" }, "call-1");
    const shown = JSON.stringify(first);

    expect(shown).not.toContain("base64");
    const token = /droppy:embedded\/[a-z0-9-]+/.exec(shown)?.[0];
    expect(token).toBeDefined();

    await executor.execute("save_image_from_url", { name: "Photo", svg: `<g><image href="${token}"/></g>` }, "call-2");
    expect(String(captured[1]!["svg"])).toContain(png);
  });

  it("rejects an invented token before the handler runs", async () => {
    const { executor, captured } = imageHarness();
    const outcome = await executor.execute("save_image_from_url", { name: "Photo", svg: '<image href="droppy:embedded/abc-1"/>' }, "call-3");

    expect(outcome.ok).toBe(false);
    expect(captured).toHaveLength(0);
  });
});

describe("DroppyToolExecutorFactory story reads", () => {
  it("marks the story read right before a tool's handler runs, so the user's next typing opens a new history entry", async () => {
    const order: string[] = [];

    const executor = DroppyToolExecutorFactory.create(
      writingTool(() => {
        order.push("handler");

        return Promise.resolve({ ok: true as const, summary: "done" });
      }),
      {
        contextKey: CONTEXT_KEY,
        isCurrent: () => true,
        getStepNumber: () => 1,
        beforeTool: () => order.push("read"),
        emit: () => {},
        createBase: () => ({ agentId: "agent", mode: "chat", contextKey: CONTEXT_KEY, turnId: "turn" }),
      },
    );

    await executor.execute("save_image_from_url", {}, "call-1");
    await executor.execute("missing_tool", {}, "call-2");

    expect(order).toEqual(["read", "handler"]);
  });
});
