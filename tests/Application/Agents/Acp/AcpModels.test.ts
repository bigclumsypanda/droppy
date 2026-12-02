import type { RequestPermissionRequest } from "@agentclientprotocol/sdk/unstable";
import { describe, expect, it } from "vitest";

import { ACP_FALLBACK_REGISTRY } from "@/Application/Agents/Acp/Config/AcpAgentConfig";
import { AcpAgents } from "@/Application/Agents/Acp/Models/AcpAgents";
import { AcpPermissionPolicy } from "@/Application/Agents/Acp/Models/AcpPermissionPolicy";
import { AcpToolScope } from "@/Application/Agents/Acp/Models/AcpToolScope";
import type { DocumentAgentRunner } from "@/Application/Agents/Interfaces/DocumentAgentRunner";
import type { DroppyBoundTool } from "@/Application/Agents/Interfaces/DroppyBoundTool";
import { SwitchingAgentRunner } from "@/Application/Agents/Models/SwitchingAgentRunner";

const ACP_AGENT = AcpAgents.define(ACP_FALLBACK_REGISTRY[0]!, { claude: "C:/claude.exe", npx: "C:/npx.cmd" }, null);

const OPTIONS: RequestPermissionRequest["options"] = [
  { optionId: "yes", name: "Allow", kind: "allow_once" },
  { optionId: "always", name: "Always allow", kind: "allow_always" },
  { optionId: "no", name: "Reject", kind: "reject_once" },
];

function asked(kind: string, toolName?: string): RequestPermissionRequest
{
  return {
    sessionId: "s-acp-1",
    options: OPTIONS,
    toolCall: { toolCallId: "t-1", title: "work", kind, ...(toolName === undefined ? {} : { _meta: { claudeCode: { toolName } } }) },
  } as RequestPermissionRequest;
}

describe("AcpPermissionPolicy", () => {
  it("lets the agent's own work through for this call only while the matching Droppy tool is on", () => {
    const policy = new AcpPermissionPolicy(() => false);

    expect(policy.decide(asked("execute"))).toEqual({ outcome: { outcome: "selected", optionId: "yes" } });
    expect(policy.decide(asked("think"))).toEqual({ outcome: { outcome: "selected", optionId: "yes" } });
  });

  it("refuses a kind of work the user switched off on the Security tab, but never Droppy's own tools", () => {
    const off = new Set(["run_command", "edit_file", "write_file"]);
    const policy = new AcpPermissionPolicy((name) => off.has(name));

    expect(policy.decide(asked("execute"))).toEqual({ outcome: { outcome: "selected", optionId: "no" } });
    expect(policy.decide(asked("edit"))).toEqual({ outcome: { outcome: "selected", optionId: "no" } });
    expect(policy.decide(asked("execute", "mcp__droppy__open_app"))).toEqual({ outcome: { outcome: "selected", optionId: "yes" } });
    expect(policy.decide(asked("read"))).toEqual({ outcome: { outcome: "selected", optionId: "yes" } });
  });
});

describe("AcpToolScope", () => {
  it("offers the agent every Droppy tool but files and commands, which it does itself", () => {
    const tool = (name: string) => ({ name }) as DroppyBoundTool;
    const offered = AcpToolScope.offered(["say", "read_file", "read_media", "run_command", "job_output", "ping", "screen_look", "web_search", "clipboard"].map(tool), ACP_AGENT);

    expect(offered.map((definition) => definition.name)).toEqual(["say", "read_media", "ping", "screen_look", "web_search", "clipboard"]);
  });

  it("keeps the agent's own tools out of a session where the user switched the same work off", () => {
    expect(AcpToolScope.disallowed(ACP_AGENT, new Set(["run_command", "web_fetch", "say"]))).toEqual(["Bash", "BashOutput", "KillShell", "PowerShell", "WebFetch"]);
  });
});

describe("SwitchingAgentRunner", () => {
  function runner(kind: "pi" | "acp", log: string[]): DocumentAgentRunner
  {
    return {
      kind,
      contextKeyFor: (chatId) => `${kind}:${chatId}`,
      switchContext: () => log.push(`${kind} switch`),
      runTurn: () => {
        log.push(`${kind} turn`);

        return Promise.resolve({ runId: kind, result: { outcome: "completed", finalText: "", steps: [], committedOperationIds: [], eventsDelivered: 0 } });
      },
      abort: () => log.push(`${kind} abort`),
      interrupt: () => log.push(`${kind} interrupt`),
    };
  }

  it("runs each turn on the runtime the mode names when it starts, and reaches every runtime when the chat changes", async () => {
    const log: string[] = [];
    let acp = false;
    const switching = new SwitchingAgentRunner({ pi: runner("pi", log), acp: runner("acp", log) }, () => (acp ? "acp" : "pi"));

    await switching.runTurn({} as never);
    acp = true;
    expect(switching.kind).toBe("acp");
    await switching.runTurn({} as never);
    switching.abort();
    switching.switchContext("chat-2");

    expect(log).toEqual(["pi turn", "acp turn", "acp abort", "pi switch", "acp switch"]);
  });
});
