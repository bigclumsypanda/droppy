import type { SessionConfigOption } from "@agentclientprotocol/sdk/unstable";
import { describe, expect, it } from "vitest";

import { ACP_FALLBACK_REGISTRY } from "@/Application/Agents/Acp/Config/AcpAgentConfig";
import type { AcpSessionOpening } from "@/Application/Agents/Acp/Interfaces/AcpSessionOpening";
import { AcpAgents } from "@/Application/Agents/Acp/Models/AcpAgents";
import type { AcpConnection } from "@/Application/Agents/Acp/Models/AcpConnection";
import { AcpSessions } from "@/Application/Agents/Acp/Models/AcpSessions";

const MODEL = {
  id: "model",
  name: "Model",
  category: "model",
  type: "select",
  currentValue: "sonnet",
  options: [{ value: "sonnet", name: "Sonnet 5.5" }, { value: "claude-haiku-4-5", name: "Haiku 4.5" }],
};

const EFFORT = {
  id: "effort",
  name: "Effort",
  category: "thought_level",
  type: "select",
  currentValue: "medium",
  options: [{ value: "low", name: "Low" }, { value: "medium", name: "Medium" }],
};

const AGENT = AcpAgents.define(ACP_FALLBACK_REGISTRY[0]!, { claude: "/usr/local/bin/claude-sessions-test", npx: "/usr/local/bin/npx" }, null);

const OPENING: AcpSessionOpening = {
  cwd: "/tmp/acp-sessions-test",
  instructions: () => "",
  persona: "Droppy",
  disallowed: [],
  muted: [],
  model: "claude-haiku-4-5",
  effort: "low",
};

/** An agent like Claude Code's adapter: Haiku 4.5 has no effort, so choosing it takes that option away. */
function connection(asked: string[]): AcpConnection
{
  return {
    openSession: () => Promise.resolve({ sessionId: "acp-sessions-test", options: [MODEL, EFFORT] as unknown as SessionConfigOption[] }),
    choose: (_session: string, configId: string, value: string) => {
      asked.push(`${configId}=${value}`);

      return Promise.resolve(configId === "model" ? ([{ ...MODEL, currentValue: value }] as unknown as SessionConfigOption[]) : null);
    },
  } as unknown as AcpConnection;
}

describe("AcpSessions", () => {
  it("does not set an option the model the chat chose took away", async () => {
    const asked: string[] = [];
    const sessions = new AcpSessions(AGENT);

    const { choices } = await sessions.session(connection(asked), "acp-sessions-test-chat", OPENING);

    expect(asked).toEqual(["model=claude-haiku-4-5"]);
    expect(choices.get("effort")).toBeNull();
    expect(choices.currentName("model")).toBe("Haiku 4.5");
  });

  it("opens the chat's session again when its companion changed, and keeps it otherwise", async () => {
    const opened: string[] = [];
    const sessions = new AcpSessions(AGENT);

    const agent = {
      openSession: () => {
        opened.push(`acp-persona-${opened.length}`);

        return Promise.resolve({ sessionId: opened.at(-1)!, options: [] as SessionConfigOption[] });
      },
      choose: () => Promise.resolve(null),
    } as unknown as AcpConnection;

    const first = await sessions.session(agent, "acp-persona-chat", { ...OPENING, persona: "Captain" });
    const same = await sessions.session(agent, "acp-persona-chat", { ...OPENING, persona: "Captain" });
    const other = await sessions.session(agent, "acp-persona-other", { ...OPENING, persona: "Droppy" });
    const changed = await sessions.session(agent, "acp-persona-chat", { ...OPENING, persona: "Hoot" });

    expect([first.fresh, same.fresh, other.fresh, changed.fresh]).toEqual([true, false, true, true]);
    expect([first.sessionId, same.sessionId, other.sessionId, changed.sessionId]).toEqual(["acp-persona-0", "acp-persona-0", "acp-persona-1", "acp-persona-2"]);
  });
});
