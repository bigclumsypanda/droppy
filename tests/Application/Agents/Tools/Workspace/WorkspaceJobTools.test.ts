import { describe, expect, it } from "vitest";

import type { DroppyBoundTool } from "@/Application/Agents/Interfaces/DroppyBoundTool";
import { AgentBackground } from "@/Application/Agents/Models/AgentBackground";
import { WorkspaceToolSet } from "@/Application/Agents/Tools/Workspace/WorkspaceToolSet";
import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";

describe("workspace background tools", () => {
  it("starts a command in the background, reads it, stops it and sets a reminder, all in the chat's own background", async () => {
    const started: string[] = [];

    const port = {
      startJob: (request: { readonly id: string; readonly command: string }) => {
        started.push(`${request.id} ${request.command}`);

        return Promise.resolve();
      },
      readJob: () => Promise.resolve({ text: "listening on 5173\n", next: 18, skipped: 0, running: true, exitCode: null }),
      stopJob: () => Promise.resolve(true),
    } as unknown as WorkspacePort;

    const background = new AgentBackground(port);

    const set = WorkspaceToolSet.create(
      {
        port,
        web: {
          search: () => Promise.resolve({ results: [], answeredBy: [], note: null, unavailable: false }),
          read: () => Promise.reject(new Error("offline")),
          download: () => Promise.reject(new Error("offline")),
        },
        place: () => Promise.resolve({ folder: "/home/user/site", home: "/home/user" }),
      },
      false,
      { background, chatId: "chat-a" },
    );

    const tools = new Map(set.map((tool) => [tool.name, tool]));
    const run = (name: string, input: Record<string, unknown>) => (tools.get(name) as DroppyBoundTool).handle(input, { contextKey: "test", isCurrent: () => true });

    const begun = await run("run_command", { command: "npm run dev", background: true });

    expect(begun).toMatchObject({ ok: true });
    expect((begun as { summary: string }).summary).toContain("Started job1 in the background");
    expect(started).toEqual(["job1 npm run dev"]);

    expect(await run("job_output", {})).toMatchObject({ ok: true, summary: "job1: running — npm run dev" });
    expect(await run("job_output", { id: "job1" })).toMatchObject({ ok: true, summary: "job1 still running.\nlistening on 5173" });
    expect(await run("job_stop", { id: "job1" })).toMatchObject({ ok: true, summary: "job1 stopped." });
    expect(await run("ping", { in_seconds: 90, note: "look at the page" })).toMatchObject({ ok: true, summary: "Reminder ping2 set for 90 s from now." });

    background.dispose();
  });

  it("moves a command the user's new message interrupted to the background instead of stopping it", async () => {
    const detached: string[] = [];
    let finish: ((result: unknown) => void) | null = null;

    const port = {
      runCommand: () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
      cancelCommand: () => Promise.reject(new Error("an interrupted command is not cancelled")),
      detachCommand: (runId: string, jobId: string) => {
        detached.push(`${runId} -> ${jobId}`);
        finish?.({ exitCode: null, output: "compiling 3 of 9\n", timedOut: false, cancelled: false, omittedBytes: 0, detached: jobId });

        return Promise.resolve(true);
      },
      startJob: () => Promise.resolve(),
      readJob: () => Promise.resolve({ text: "", next: 0, skipped: 0, running: true, exitCode: null }),
      stopJob: () => Promise.resolve(true),
    } as unknown as WorkspacePort;

    const background = new AgentBackground(port);

    const set = WorkspaceToolSet.create(
      {
        port,
        web: {
          search: () => Promise.resolve({ results: [], answeredBy: [], note: null, unavailable: false }),
          read: () => Promise.reject(new Error("offline")),
          download: () => Promise.reject(new Error("offline")),
        },
        place: () => Promise.resolve({ folder: "/home/user/site", home: "/home/user" }),
      },
      false,
      { background, chatId: "chat-interrupted" },
    );

    const tool = set.find((each) => each.name === "run_command") as DroppyBoundTool;
    const turn = new AbortController();

    const running = tool.handle({ command: "npm run build" }, { contextKey: "test", isCurrent: () => true, signal: turn.signal, interrupted: () => true });

    await Promise.resolve();
    await Promise.resolve();
    turn.abort();

    const answer = await running as { readonly ok: boolean; readonly summary: string };

    expect(detached).toHaveLength(1);
    expect(answer.ok).toBe(true);
    expect(answer.summary).toContain("Moved to the background as job1");
    expect(answer.summary).toContain("compiling 3 of 9");
    expect(background.takeMoved("chat-interrupted").map((job) => job.command)).toEqual(["npm run build"]);

    background.dispose();
  });
});
