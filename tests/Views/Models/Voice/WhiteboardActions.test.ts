import { afterEach, describe, expect, it, vi } from "vitest";

import type { McpServerRuntimeState } from "@/Application/Mcp/Interfaces/McpServerRuntimeState";
import type { RemoteMcpSnapshot } from "@/Application/Mcp/Interfaces/RemoteMcpSnapshot";
import { WhiteboardActions } from "@/Views/Models/Voice/WhiteboardActions";
import { WhiteboardItemReader } from "@/Views/Models/Voice/WhiteboardItemReader";

const PLACE = { id: "a1", number: 1, after: null, turn: "t1", ready: true };

function server(status: McpServerRuntimeState["status"], message: string | null = null): McpServerRuntimeState
{
  return { serverId: "project:linear", displayName: "linear", status, serverName: null, serverVersion: null, protocolVersion: null, registeredToolCount: 12, message, nextAttemptAt: null, tools: [] };
}

function actions(options: { readonly servers?: () => readonly McpServerRuntimeState[]; readonly reconnect?: () => void; readonly refresh?: () => void } = {})
{
  const listeners = new Set<(snapshot: RemoteMcpSnapshot) => void>();
  const runCommand = vi.fn(() => Promise.resolve({ exitCode: 0, output: "added 1 package\n", timedOut: false, cancelled: false, omittedBytes: 0, detached: null }));
  const openLink = vi.fn(() => Promise.resolve());
  const snapshot = (): RemoteMcpSnapshot => ({ projectId: "p", servers: options.servers?.() ?? [], issues: [] });

  const whiteboard = new WhiteboardActions({
    port: { runCommand, cancelCommand: () => Promise.resolve(true) },
    openLink,
    mcp: {
      snapshot,
      subscribe: (listener) => {
        listeners.add(listener);

        return () => listeners.delete(listener);
      },
      reconnect: () => {
        options.reconnect?.();

        return Promise.resolve(snapshot());
      },
    },
    refresh: () => {
      options.refresh?.();
      listeners.forEach((listener) => listener(snapshot()));
    },
    place: () => Promise.resolve({ folder: "C:/project", home: "C:/home" }),
  });

  return { whiteboard, runCommand, openLink };
}

describe("WhiteboardActions", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("runs the block's command in the chat's folder and tells the agent how it ended, with its output", async () => {
    const { whiteboard, runCommand } = actions();
    const ran = await whiteboard.run("npm install -g some-mcp", "run-1");

    expect(runCommand).toHaveBeenCalledWith(expect.objectContaining({ id: "run-1", cwd: "C:/project", command: "npm install -g some-mcp" }));
    expect(ran.message).toBe("[I ran `npm install -g some-mcp` from the block: exit code 0, output: added 1 package]");
    expect(WhiteboardActions.said(ran.message)).toBe(ran.message);
  });

  it("opens only https pages", async () => {
    const { whiteboard, openLink } = actions();

    await whiteboard.open("https://github.com/settings/tokens");
    await expect(whiteboard.open("file:///C:/Windows/System32/calc.exe")).rejects.toThrow();
    expect(openLink).toHaveBeenCalledTimes(1);
  });

  it("signs in to a server just written to .mcp.json once it is read, and says how it went", async () => {
    let state: McpServerRuntimeState | null = null;

    const { whiteboard } = actions({
      servers: () => state === null ? [] : [state],
      refresh: () => {
        state = server("error", "sign-in required");
      },
      reconnect: () => {
        state = server("connected");
      },
    });

    await expect(whiteboard.signIn("linear")).resolves.toBe("[I signed in to the MCP server linear: connected, 12 tools]");
  });

  it("says when no server has that name, after waiting for the file to be read", async () => {
    vi.useFakeTimers();
    const { whiteboard } = actions();
    const answer = whiteboard.signIn("missing");

    await vi.advanceTimersByTimeAsync(10_000);
    await expect(answer).resolves.toBe("[There is no MCP server named missing in .mcp.json, or it is switched off]");
  });
});

describe("WhiteboardItemReader show_action", () => {
  it("reads the one thing the block does, and no link that is not https", () => {
    expect(WhiteboardItemReader.read("show_action", { title: "Install", command: "uvx tool" }, PLACE)).toMatchObject({
      kind: "action",
      title: "Install",
      action: { kind: "command", command: "uvx tool" },
    });

    expect(WhiteboardItemReader.read("show_action", { title: "Sign in", sign_in: " linear " }, PLACE)).toMatchObject({ action: { kind: "sign_in", server: "linear" } });
    expect(WhiteboardItemReader.read("show_action", { title: "Page", url: "http://example.com" }, PLACE)).toMatchObject({ action: null });
  });
});
