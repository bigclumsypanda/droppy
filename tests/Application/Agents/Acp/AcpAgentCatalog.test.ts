// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

import { ACP_FALLBACK_REGISTRY, ACP_KNOWN_AGENTS, ACP_REGISTRY_URL } from "@/Application/Agents/Acp/Config/AcpAgentConfig";
import type { AcpRegistryEntry } from "@/Application/Agents/Acp/Interfaces/AcpRegistryEntry";
import { AcpAgentCatalog } from "@/Application/Agents/Acp/Models/AcpAgentCatalog";
import { AcpAgents } from "@/Application/Agents/Acp/Models/AcpAgents";

const CLAUDE = ACP_FALLBACK_REGISTRY[0]!;
const BUNDLED = ACP_KNOWN_AGENTS["claude-acp"]!.bundled!;
const ICON_URL = "https://cdn.example.test/catalog-agent.svg";
const STRANGER: AcpRegistryEntry = { id: "catalog-stranger", name: "Stranger Agent", version: "1.2.3", icon: ICON_URL, distribution: { npx: { package: "catalog-stranger-acp", args: ["--acp"] } } };

function bytes(text: string): { readonly bytes: Uint8Array; readonly contentType: string }
{
  return { bytes: new TextEncoder().encode(text), contentType: "application/octet-stream" };
}

describe("AcpAgents", () => {
  it("starts the program Droppy ships first, then npx, and tells Claude Code which claude to run", () => {
    const agent = AcpAgents.define(CLAUDE, { claude: "C:/claude.exe", [BUNDLED]: "C:/Droppy/acp/claude-agent-acp.exe", npx: "C:/npx.cmd" }, null);

    expect(agent.installed).toBe(true);
    expect(agent.launches.map((launch) => launch.command)).toEqual([BUNDLED, "npx"]);
    expect(agent.launches[1]?.args).toEqual(["-y", `${CLAUDE.distribution.npx!.package}@${CLAUDE.version}`]);
    expect(agent.launches.every((launch) => launch.env.CLAUDE_CODE_EXECUTABLE === "claude")).toBe(true);
  });

  it("lists Claude Code without its CLI but cannot start it: Droppy offers no sign-in of its own", () => {
    const agent = AcpAgents.define(CLAUDE, { [BUNDLED]: "C:/Droppy/acp/claude-agent-acp.exe", npx: "C:/npx.cmd" }, null);

    expect(agent.launches).toEqual([]);
  });

  it("starts a CLI that speaks ACP itself with its own arguments", () => {
    const gemini = ACP_FALLBACK_REGISTRY.find((entry) => entry.id === "gemini")!;
    const agent = AcpAgents.define(gemini, { gemini: "C:/gemini.cmd" }, null);

    expect(agent.launches).toEqual([{ command: "gemini", args: ["--acp"], env: {} }]);
    expect(agent.replaces).toContain("run_command");
  });

  it("pins a package to the registry's version only when the registry did not already", () => {
    expect(AcpAgents.pinned("@agentclientprotocol/codex-acp@2.12.1", "2.12.1")).toBe("@agentclientprotocol/codex-acp@2.12.1");
    expect(AcpAgents.pinned("@agentclientprotocol/codex-acp", "2.12.1")).toBe("@agentclientprotocol/codex-acp@2.12.1");
    expect(AcpAgents.pinned("plain-acp", "0.1.0")).toBe("plain-acp@0.1.0");
  });

  it("looks for each known CLI, what Droppy ships, npx and uvx once", () => {
    expect(AcpAgents.programs([CLAUDE, CLAUDE, STRANGER])).toEqual(["claude", BUNDLED, "npx", "uvx"]);
  });
});

describe("AcpAgentCatalog", () => {
  it("reads the registry, puts installed agents first and keeps only sanitized icons", async () => {
    const asked: string[] = [];
    const registry = JSON.stringify({ agents: [STRANGER, { ...CLAUDE, icon: "https://cdn.example.test/bad.svg" }, { id: 7 }] });

    const web = {
      download: (url: string) => {
        asked.push(url);

        if (url === ACP_REGISTRY_URL) {
          return Promise.resolve(bytes(registry));
        }

        return Promise.resolve(bytes(url === ICON_URL ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16"/></svg>` : `<svg><script>alert(1)</script></svg>`));
      },
    };

    const port = { findPrograms: (names: readonly string[]) => Promise.resolve(Object.fromEntries(names.map((name) => [name, name === "claude" || name === "npx" ? `C:/${name}` : null]))) };
    const catalog = new AcpAgentCatalog(web, port);
    let told = 0;
    catalog.subscribe(() => (told += 1));

    const agents = await catalog.list();

    // The list stands at once, without icons; they come in afterwards.
    expect(agents[0]?.id).toBe("claude-acp");
    expect(agents.every((agent) => agent.icon === null)).toBe(true);
    expect(agents.some((agent) => agent.id === "codex-acp")).toBe(true);
    await vi.waitFor(() => expect(told).toBe(2));

    const drawn = catalog.current();

    expect(decodeURIComponent(drawn[0]?.icon ?? "")).not.toContain("script");
    expect(drawn.find((agent) => agent.id === "catalog-stranger")?.icon).toMatch(/^data:image\/svg\+xml;charset=utf-8,/u);

    await catalog.list();
    expect(asked.filter((url) => url === ACP_REGISTRY_URL)).toHaveLength(1);
  });

  it("offers the agents Droppy knows when the registry cannot be read", async () => {
    const catalog = new AcpAgentCatalog({ download: () => Promise.reject(new Error("offline")) }, { findPrograms: () => Promise.resolve({}) });

    expect((await catalog.list()).map((agent) => agent.id).sort()).toEqual(ACP_FALLBACK_REGISTRY.map((entry) => entry.id).sort());
  });
});
