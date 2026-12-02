/**
 * Fails if the frontend reaches a native agent loop or the Rust crate gains a Goose runtime, an MCP crate or a tool
 * catalogue: MCP servers are reached from the webview only.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const REPO_ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SRC_ROOT = join(REPO_ROOT, "src");
const RUST_SRC_ROOT = join(REPO_ROOT, "src-tauri", "src");

function walk(directory: string): string[]
{
  const files: string[] = [];

  for (const entry of readdirSync(directory)) {
    const path = join(directory, entry);

    if (statSync(path).isDirectory()) {
      files.push(...walk(path));
      continue;
    }

    files.push(path);
  }

  return files;
}

function readAll(directory: string, extensions: readonly string[]): { path: string; content: string }[]
{
  return walk(directory)
    .filter((path) => extensions.includes(extname(path)))
    .map((path) => ({ path, content: readFileSync(path, "utf8") }));
}

function relative(path: string): string
{
  return path.slice(REPO_ROOT.length);
}

describe("browser Pi runtime boundary", () => {
  it("never references the removed native agent commands or embedded runner", () => {
    const forbidden = [
      "agent.start_turn",
      "agent.cancel_turn",
      "agent.tool_result",
      "AGENT_TOOL_CALL_EVENT",
      "EmbeddedDocumentAgentRunner",
      "AgentAdapter",
    ];

    const offenders: string[] = [];

    for (const file of readAll(SRC_ROOT, [".ts", ".tsx"])) {
      if (file.path.includes("Infrastructure/Native/Tauri")) {
        continue;
      }

      for (const token of forbidden) {
        if (file.content.includes(token)) {
          offenders.push(`${relative(file.path)} → ${token}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it("keeps the Rust crate free of the Goose agent runtime and its crates", () => {
    const offenders: string[] = [];

    for (const file of readAll(RUST_SRC_ROOT, [".rs"])) {
      if (/\bgoose|goosed|\bgdk\b|rmcp/i.test(file.content)) {
        offenders.push(relative(file.path));
      }
    }

    const cargo = readFileSync(join(REPO_ROOT, "src-tauri", "Cargo.toml"), "utf8");

    expect(offenders).toEqual([]);
    expect(cargo).not.toMatch(/goose/);
    expect(() => statSync(join(RUST_SRC_ROOT, "agent"))).toThrow();
  });

  it("keeps the removed local MCP server and its rmcp crate out of the Rust crate", () => {
    const cargo = readFileSync(join(REPO_ROOT, "src-tauri", "Cargo.toml"), "utf8");

    expect(cargo).not.toMatch(/rmcp/);
    expect(() => statSync(join(RUST_SRC_ROOT, "mcp_server"))).toThrow();
  });

  it("keeps the Pi application engine free of Tauri, Node and native imports", () => {
    const piRoot = join(SRC_ROOT, "Application", "Agents", "Pi");

    const forbidden = [
      { label: "@tauri-apps", pattern: /@tauri-apps/ },
      { label: "__TAURI__", pattern: /__TAURI__/ },
      { label: "node: builtin", pattern: /from\s+"node:/ },
      { label: "Infrastructure/Composition import", pattern: /from\s+"@\/(Infrastructure|Composition)/ },
    ];

    for (const file of readAll(piRoot, [".ts"])) {
      for (const rule of forbidden) {
        expect(rule.pattern.test(file.content), `${relative(file.path)} must not reference ${rule.label}`).toBe(false);
      }
    }
  });
});
