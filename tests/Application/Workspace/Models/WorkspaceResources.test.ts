import { describe, expect, it } from "vitest";

import { WorkspaceMcpConfig } from "@/Application/Workspace/Models/WorkspaceMcpConfig";
import { WorkspaceResources } from "@/Application/Workspace/Models/WorkspaceResources";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const HOME = "/home/user";
const PROJECT = "/home/user/site";

async function write(bridge: MockNativeBridge, path: string, text: string): Promise<void>
{
  await bridge.writeWorkspaceBytes(path, new TextEncoder().encode(text));
}

function skill(name: string, description: string): string
{
  return `---\nname: ${name}\ndescription: >\n  ${description}\n---\nBody of ${name}.\n`;
}

describe("WorkspaceResources", () => {
  it("reads the folder's AGENTS.md, else its CLAUDE.md, and nothing from an empty folder", async () => {
    const bridge = new MockNativeBridge({});
    const resources = new WorkspaceResources(bridge);

    expect(await resources.instructions(PROJECT)).toBeNull();

    await write(bridge, `${PROJECT}/CLAUDE.md`, "Use tabs.");
    expect(await resources.instructions(PROJECT)).toEqual({ file: "CLAUDE.md", text: "Use tabs." });

    await write(bridge, `${PROJECT}/AGENTS.md`, "# Site\nBuild with pnpm.\n");
    expect(await resources.instructions(PROJECT)).toEqual({ file: "AGENTS.md", text: "# Site\nBuild with pnpm." });
  });

  it("lists the project's skills, then the home folder's it does not override, and skips one with no description", async () => {
    const bridge = new MockNativeBridge({});
    await write(bridge, `${PROJECT}/.agents/skills/deploy/SKILL.md`, skill("deploy", "Ship the site."));
    await write(bridge, `${HOME}/.agents/skills/deploy/SKILL.md`, skill("deploy", "Ship anything."));
    await write(bridge, `${HOME}/.agents/skills/notes/SKILL.md`, skill("notes", "Keep notes."));
    await write(bridge, `${HOME}/.claude/skills/empty/SKILL.md`, "---\nname: empty\n---\n");

    const skills = await new WorkspaceResources(bridge).skills(PROJECT, HOME);

    expect(skills.map((found) => [found.name, found.description, found.scope])).toEqual([
      ["deploy", "Ship the site.", "project"],
      ["notes", "Keep notes.", "global"],
    ]);

    expect(skills[0]?.path).toBe(`${PROJECT}/.agents/skills/deploy/SKILL.md`);
  });
});

describe("WorkspaceMcpConfig", () => {
  it("reads local and remote servers, the project's winning whole over the home folder's", async () => {
    const bridge = new MockNativeBridge({});

    await write(
      bridge,
      `${HOME}/.mcp.json`,
      JSON.stringify({
        mcpServers: {
          files: { command: "npx", args: ["-y", "server-files", "${ROOT:-/tmp}"] },
          search: { type: "http", url: "https://example.org/mcp", headers: { Authorization: "Bearer ${KEY}" } },
        },
      }),
    );

    await write(
      bridge,
      `${PROJECT}/.mcp.json`,
      JSON.stringify({
        mcpServers: {
          files: { command: "node", args: ["local.mjs"], env: { MODE: "dev" }, cwd: "tools" },
          broken: { url: "https://example.org/x" },
        },
      }),
    );

    const servers = await new WorkspaceMcpConfig(bridge).servers(PROJECT, HOME);
    const byName = Object.fromEntries(servers.map((server) => [`${server.scope}:${server.name}`, server]));

    expect(Object.keys(byName)).toEqual(["project:files", "project:broken", "global:search"]);
    expect(byName["project:files"]?.config).toMatchObject({ transportPolicy: "stdio", stdio: { command: "node", args: ["local.mjs"], env: { MODE: "dev" }, cwd: `${PROJECT}/tools` } });
    expect(byName["project:broken"]?.problem).toContain('"type"');
    expect(byName["global:search"]?.config).toMatchObject({ transportPolicy: "streamable-http", url: "https://example.org/mcp", headers: { Authorization: "Bearer ${KEY}" } });
  });

  it("fills a variable from the entry's own env and leaves the rest for the native side", () => {
    const [server] = WorkspaceMcpConfig.parse(JSON.stringify({ mcpServers: { a: { command: "tool", args: ["${DIR}", "${HOME_DIR:-x}", "${MISSING}"], env: { DIR: "/data" } } } }), {
      root: PROJECT,
      scope: "project",
      file: `${PROJECT}/.mcp.json`,
    });

    expect(server?.config?.stdio?.args).toEqual(["/data", "x", "${MISSING}"]);
  });

  it("signs in to a remote server marked oauth, keeping its tokens under the server's own key", () => {
    const where = { root: PROJECT, scope: "project" as const, file: `${PROJECT}/.mcp.json` };

    const [signed, plain] = WorkspaceMcpConfig.parse(
      JSON.stringify({ mcpServers: { linear: { type: "http", url: "https://mcp.linear.app/mcp", oauth: true }, open: { type: "http", url: "https://example.com/mcp" } } }),
      where,
    );

    expect(signed?.config).toMatchObject({ authMode: "oauth", secretRef: "p_linear", transportPolicy: "streamable-http" });
    expect(plain?.config).toMatchObject({ authMode: "none", secretRef: null });
  });
});
