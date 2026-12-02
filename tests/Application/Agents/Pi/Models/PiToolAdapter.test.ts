import type { AgentTool } from "@earendil-works/pi-agent-core";
import { describe, expect, it } from "vitest";

import type { DroppyBoundTool } from "@/Application/Agents/Interfaces/DroppyBoundTool";
import type { DroppyToolExecutor } from "@/Application/Agents/Interfaces/DroppyToolExecutor";
import { PiToolAdapter } from "@/Application/Agents/Pi/Models/PiToolAdapter";
import type { DroppyToolKind } from "@/Application/Agents/Types/DroppyToolKind";
import type { DroppyToolOutcome } from "@/Application/Agents/Types/DroppyToolOutcome";

interface Execution
{
  readonly name: string;
  readonly input: unknown;
  readonly toolCallId: string;
}

class FakeExecutor implements DroppyToolExecutor
{
  readonly definitions: readonly DroppyBoundTool[];
  readonly executions: Execution[] = [];
  private readonly outcomes: Readonly<Record<string, DroppyToolOutcome>>;

  constructor(definitions: readonly DroppyBoundTool[], outcomes: Readonly<Record<string, DroppyToolOutcome>>)
  {
    this.definitions = definitions;
    this.outcomes = outcomes;
  }

  execute(name: string, input: unknown, toolCallId: string): Promise<DroppyToolOutcome>
  {
    this.executions.push({ name, input, toolCallId });

    return Promise.resolve(this.outcomes[name] ?? { ok: true });
  }

  records(): readonly []
  {
    return [];
  }
}

function boundTool(name: string, kind: DroppyToolKind): DroppyBoundTool
{
  return {
    name,
    kind,
    description: `${name} description`,
    inputSchema: { type: "object", properties: { value: { type: "string" } }, required: [], additionalProperties: false },
    validate: () => ({ ok: true, value: {} }),
    handle: () => Promise.resolve({ ok: true }),
  };
}

async function executeTool(tool: AgentTool, toolCallId: string, input: unknown): Promise<Awaited<ReturnType<AgentTool["execute"]>>>
{
  return tool.execute(toolCallId, input, undefined);
}

describe("PiToolAdapter", () => {
  it("keeps Droppy names, schemas and sequential mutation execution", () => {
    const definitions = [boundTool("read_project_file", "read"), boundTool("save_image_from_url", "mutation")];
    const tools = PiToolAdapter.toAgentTools(definitions, new FakeExecutor(definitions, {}));
    const read = tools.find((tool) => tool.name === "read_project_file");
    const mutation = tools.find((tool) => tool.name === "save_image_from_url");

    expect(read?.parameters).toEqual(definitions[0]?.inputSchema);
    expect(read?.executionMode).toBeUndefined();
    expect(mutation?.executionMode).toBe("sequential");
  });

  it("executes through the shared Droppy executor and forwards the tool-call id", async () => {
    const definitions = [boundTool("read_project_file", "read")];

    const executor = new FakeExecutor(definitions, {
      read_project_file: { ok: true, summary: "layer summary", data: { revision: 4, layerId: "l1" } },
    });

    const [tool] = PiToolAdapter.toAgentTools(definitions, executor);

    if (tool === undefined) {
      throw new Error("expected one tool");
    }

    const result = await executeTool(tool, "call-1", { layerId: "l1" });

    expect(executor.executions).toEqual([{ name: "read_project_file", input: { layerId: "l1" }, toolCallId: "call-1" }]);
    expect(result.content[0]).toMatchObject({ type: "text" });
    expect(JSON.stringify(result.content)).toContain("layer summary");
  });

  it("surfaces a rendered image as an image content part without leaking base64 into text", async () => {
    const definitions = [boundTool("read_project_file", "read")];

    const executor = new FakeExecutor(definitions, {
      read_project_file: {
        ok: true,
        summary: "render ready",
        data: { revision: 2, image: { mediaType: "image/png", dataBase64: "QUJD", width: 16, height: 16 } },
      },
    });

    const [tool] = PiToolAdapter.toAgentTools(definitions, executor);

    if (tool === undefined) {
      throw new Error("expected one tool");
    }

    const result = await executeTool(tool, "call-2", {});
    const image = result.content.find((part) => part.type === "image");
    const text = result.content.find((part) => part.type === "text");

    expect(image).toEqual({ type: "image", mimeType: "image/png", data: "QUJD" });
    expect(text?.type === "text" ? text.text : "").not.toContain("QUJD");
  });

  it("turns a failed outcome into a thrown tool error for Pi", async () => {
    const definitions = [boundTool("save_image_from_url", "mutation")];

    const executor = new FakeExecutor(definitions, {
      save_image_from_url: { ok: false, error: "stale revision", conflict: true },
    });

    const [tool] = PiToolAdapter.toAgentTools(definitions, executor);

    if (tool === undefined) {
      throw new Error("expected one tool");
    }

    await expect(executeTool(tool, "call-3", { layerId: "l1" })).rejects.toThrow("stale revision");
  });
});
