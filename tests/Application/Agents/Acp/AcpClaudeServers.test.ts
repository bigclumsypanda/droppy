import { describe, expect, it } from "vitest";

import { AcpClaudeServers } from "@/Application/Agents/Acp/Models/AcpClaudeServers";

describe("AcpClaudeServers", () => {
  it("reads Claude Code's own MCP servers and their tools from a turn's init message", () => {
    const params = {
      sessionId: "s",
      message: {
        type: "system",
        subtype: "init",
        mcp_servers: [{ name: "blender", status: "connected" }, { name: "nodaw", status: "failed" }],
        tools: ["Read", "mcp__blender__look", "mcp__blender__run", "mcp__droppy__say"],
      },
    };

    expect(AcpClaudeServers.read(params)).toEqual([{ name: "blender", status: "connected", tools: 2 }, { name: "nodaw", status: "failed", tools: 0 }]);
  });

  it("is not told by any other message", () => {
    expect(AcpClaudeServers.read({ message: { type: "assistant" } })).toBeNull();
    expect(AcpClaudeServers.read(null)).toBeNull();
  });
});
