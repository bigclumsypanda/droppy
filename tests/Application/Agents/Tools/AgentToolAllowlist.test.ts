import { describe, expect, it } from "vitest";

import { CHAT_ATTACHMENT_TOOL_NAMES, CHAT_INQUIRY_TOOL_NAMES, FORBIDDEN_AGENT_TOOL_NAMES, PROJECT_FILE_TOOL_NAMES, PROJECT_RESOURCE_TOOL_NAMES } from "@/Application/Agents/Config/AgentToolNames";
import { AgentToolAllowlist } from "@/Application/Agents/Tools/AgentToolAllowlist";
import { MCP_TOOL_NAME_PATTERN } from "@/Application/Mcp/Config/McpConfig";

const LOCAL_TOOL_NAMES: readonly string[] = [...PROJECT_RESOURCE_TOOL_NAMES, ...PROJECT_FILE_TOOL_NAMES, ...CHAT_ATTACHMENT_TOOL_NAMES, ...CHAT_INQUIRY_TOOL_NAMES];

describe("AgentToolAllowlist", () => {
  it("allows every known local tool", () => {
    expect(() => AgentToolAllowlist.assertNoForbidden(LOCAL_TOOL_NAMES)).not.toThrow();
  });

  it("allows a namespaced remote MCP tool name", () => {
    expect(() => AgentToolAllowlist.assertNoForbidden(["mcp_tracker_list_tasks"])).not.toThrow();
  });

  it("rejects a forbidden host-capability tool name", () => {
    for (const name of FORBIDDEN_AGENT_TOOL_NAMES) {
      expect(() => AgentToolAllowlist.assertNoForbidden([name])).toThrow(`tool '${name}' is not an allowed Droppy tool`);
    }
  });

  it("rejects a disguised variant of a forbidden capability", () => {
    expect(() => AgentToolAllowlist.assertNoForbidden(["fs_read"])).toThrow();
  });

  it("rejects a tool name that is neither a known local tool nor MCP-namespaced", () => {
    expect(() => AgentToolAllowlist.assertNoForbidden(["totally_made_up_tool"])).toThrow();
  });

  // Asserts the invariant AgentToolAllowlist's `mcp_` exemption depends on: no local tool may be named inside the MCP
  // namespace, or it would skip validation.
  it("never defines a local tool name inside the reserved MCP namespace", () => {
    const collisions = LOCAL_TOOL_NAMES.filter((name) => MCP_TOOL_NAME_PATTERN.test(name));

    expect(collisions).toEqual([]);
  });
});
