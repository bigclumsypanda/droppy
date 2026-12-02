import { describe, expect, it } from "vitest";

import { McpJsonEditing } from "@/Application/Workspace/Models/McpJsonEditing";

const FILE = JSON.stringify({
  mcpServers: {
    first: { command: "node", args: ["a.js"], cwd: "tools", timeout: 5000 },
    web: { type: "http", url: "https://example.com/mcp", headers: { Authorization: "Bearer ${TOKEN}" } },
  },
  other: true,
});

describe("McpJsonEditing", () => {
  it("reads an entry into the form and writes it back, keeping what the form does not know", () => {
    const draft = McpJsonEditing.draft(FILE, "first");

    expect(draft).toMatchObject({ kind: "command", command: "node", args: "a.js" });

    const renamed = JSON.parse(McpJsonEditing.save(FILE, { ...draft, name: "tools", args: 'a.js "two words"', disabled: true }, "first")) as Record<string, unknown>;

    expect(Object.keys(renamed["mcpServers"] as object)).toEqual(["tools", "web"]);
    expect((renamed["mcpServers"] as Record<string, unknown>)["tools"]).toEqual({ cwd: "tools", timeout: 5000, command: "node", args: ["a.js", "two words"], disabled: true });
    expect(renamed["other"]).toBe(true);
  });

  it("edits a remote server, removes one and checks a draft", () => {
    expect(McpJsonEditing.draft(FILE, "web")).toMatchObject({ kind: "http", headers: "Authorization: Bearer ${TOKEN}" });
    expect(Object.keys((JSON.parse(McpJsonEditing.remove(FILE, "web")) as { mcpServers: object }).mcpServers)).toEqual(["first"]);
    expect(McpJsonEditing.problem({ ...McpJsonEditing.draft("", null), name: "x y" }, [])).toBe("name");
    expect(McpJsonEditing.problem({ ...McpJsonEditing.draft("", null), name: "web", kind: "http", url: "https://a.b" }, ["web"])).toBe("taken");
    expect(McpJsonEditing.problem({ ...McpJsonEditing.draft("", null), name: "web", kind: "http", url: "https://a.b" }, [])).toBeNull();
  });
});
