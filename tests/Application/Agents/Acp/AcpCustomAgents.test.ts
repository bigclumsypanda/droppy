import { describe, expect, it } from "vitest";

import { AcpAgentCatalog } from "@/Application/Agents/Acp/Models/AcpAgentCatalog";
import { AcpCustomAgents } from "@/Application/Agents/Acp/Models/AcpCustomAgents";
import type { AgentLibraryRecord } from "@/Application/Persistence/Interfaces/AgentLibraryRecord";

function repository(rows: AgentLibraryRecord[] = [])
{
  return {
    rows,
    list: (kind: string) => Promise.resolve(rows.filter((row) => row.kind === kind)),
    put: (record: AgentLibraryRecord) => {
      rows.splice(0, rows.length, ...rows.filter((row) => row.id !== record.id), record);

      return Promise.resolve();
    },
    remove: (_kind: string, id: string) => {
      rows.splice(0, rows.length, ...rows.filter((row) => row.id !== id));

      return Promise.resolve();
    },
  };
}

const AGENT = { id: "custom-test-1", name: "My agent", command: "my-agent", args: ["--acp"], env: { MODE: "fast" }, updatedAt: "2026-11-29T00:00:00.000Z" };

describe("AcpCustomAgents", () => {
  it("keeps the agents the user added in the agent library, and skips rows that are not agents", async () => {
    const stored = repository([{ kind: "acp", id: "broken", value: '{"id":3}', updatedAt: "" }]);
    const agents = new AcpCustomAgents(stored);

    await agents.ready();
    expect(agents.list()).toEqual([]);

    await agents.put(AGENT);
    expect(agents.list()).toEqual([AGENT]);
    expect(AcpCustomAgents.decode(stored.rows.find((row) => row.id === AGENT.id)!.value)).toEqual(AGENT);

    await agents.remove(AGENT.id);
    expect(agents.list()).toEqual([]);
  });

  it("lists an added agent with the registry's, startable only when its program is found", async () => {
    const agents = new AcpCustomAgents(repository());
    await agents.put(AGENT);

    const offline = { download: () => Promise.reject(new Error("offline")) };
    const found = new AcpAgentCatalog(offline, { findPrograms: () => Promise.resolve({ "my-agent": "C:/my-agent.exe" }) }, agents);
    const missing = new AcpAgentCatalog(offline, { findPrograms: () => Promise.resolve({}) }, agents);

    expect((await found.list())[0]).toMatchObject({ id: AGENT.id, custom: true, installed: true, launches: [{ command: "my-agent", args: ["--acp"], env: { MODE: "fast" } }] });
    expect((await missing.list()).find((agent) => agent.id === AGENT.id)).toMatchObject({ installed: false, launches: [] });
  });
});
