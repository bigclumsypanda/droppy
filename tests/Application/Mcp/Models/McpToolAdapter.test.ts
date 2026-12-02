import { describe, expect, it } from "vitest";

import type { McpCallResult } from "@/Application/Mcp/Interfaces/McpCallResult";
import type { McpToolBinding } from "@/Application/Mcp/Interfaces/McpToolBinding";
import { McpToolAdapter } from "@/Application/Mcp/Models/McpToolAdapter";

function binding(call: McpToolBinding["call"]): McpToolBinding
{
  return {
    modelName: "mcp_server_list_tasks",
    serverId: "server-1",
    serverDisplayName: "Server",
    toolName: "list_tasks",
    description: "List tasks",
    inputSchema: { type: "object" },
    readOnly: null,
    call,
  };
}

const success: McpCallResult = { isError: false, content: [{ type: "text", text: "ok" }], structuredContent: null };

describe("McpToolAdapter", () => {
  it("returns converted content plus assistant-ui metadata", async () => {
    const tool = McpToolAdapter.toAgentTools([binding(() => Promise.resolve(success))])[0]!;
    const result = await tool.execute("call-1", {}, undefined);

    expect(result.content).toEqual([{ type: "text", text: "ok" }]);

    expect(result.details).toMatchObject({
      mcp: { serverDisplayName: "Server", toolName: "list_tasks", status: "completed", readOnly: null },
    });
  });

  it("calls through the binding offered now, and refuses once the tool is no longer offered", async () => {
    let offered = [binding(() => Promise.resolve({ ...success, content: [{ type: "text", text: "reconnected" }] }))];
    const tool = McpToolAdapter.toAgentTools([binding(() => Promise.reject(new Error("closed client")))], () => offered)[0]!;

    expect((await tool.execute("call-1", {}, undefined)).content).toEqual([{ type: "text", text: "reconnected" }]);

    offered = [];

    await expect(tool.execute("call-2", {}, undefined)).rejects.toThrow("not available now");
  });

  it("names the project files the result was kept as for the chat card", async () => {
    const kept = { files: [{ id: "f0123456789ab", name: "fox.png", mediaType: "image/png" }], problems: [] };
    const tool = McpToolAdapter.toAgentTools([binding(() => Promise.resolve({ ...success, kept }))])[0]!;

    expect((await tool.execute("call-1", {}, undefined)).details).toMatchObject({ mcp: { files: kept.files } });
  });

  it("throws a tool error when the MCP result is an error", async () => {
    const errorResult: McpCallResult = { isError: true, content: [{ type: "text", text: "boom" }], structuredContent: null };
    const tool = McpToolAdapter.toAgentTools([binding(() => Promise.resolve(errorResult))])[0]!;

    await expect(tool.execute("call-1", {}, undefined)).rejects.toThrow("boom");
  });
});
