import { afterEach, describe, expect, it, vi } from "vitest";

import { AgentBackground } from "@/Application/Agents/Models/AgentBackground";
import type { WorkspaceJobEnd } from "@/Application/Ports/Interfaces/WorkspaceJobEnd";
import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";

function nativeJobs()
{
  const output = new Map<string, string>();
  const enders = new Map<string, (end: WorkspaceJobEnd) => void>();
  const stopped: string[] = [];
  /** Foreground runs still going, which a detach hands over. */
  const running = new Set<string>();

  const port: Pick<WorkspacePort, "startJob" | "readJob" | "stopJob" | "detachCommand"> = {
    startJob: (request, onEnded) => {
      output.set(request.id, "");
      enders.set(request.id, onEnded);

      return Promise.resolve();
    },
    readJob: (id, from) => {
      const text = output.get(id) ?? "";

      return Promise.resolve({ text: text.slice(from), next: text.length, skipped: 0, running: enders.has(id), exitCode: null });
    },
    stopJob: (id) => {
      stopped.push(id);

      return Promise.resolve(true);
    },
    detachCommand: (runId, jobId, onEnded) => {
      if (!running.delete(runId)) {
        return Promise.resolve(false);
      }

      output.set(jobId, "");
      enders.set(jobId, onEnded);

      return Promise.resolve(true);
    },
  };

  return {
    port,
    stopped,
    running,
    write: (id: string, text: string) => output.set(id, (output.get(id) ?? "") + text),
    end: (id: string, end: WorkspaceJobEnd) => {
      enders.get(id)?.(end);
      enders.delete(id);
    },
  };
}

describe("AgentBackground", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("runs a job for its chat, reads what is new each time, and leaves a message in that chat when it ends", async () => {
    const native = nativeJobs();
    const background = new AgentBackground(native.port, () => 0);
    let heard = 0;

    background.subscribe(() => {
      heard += 1;
    });

    const job = await background.start("chat-a", "/work", "npm run build");

    native.write(job.id, "compiling\n");
    expect((await background.read(job)).text).toBe("compiling\n");

    native.write(job.id, "done\n");
    expect((await background.read(job)).text).toBe("done\n");
    expect(background.list("chat-a").map((each) => each.id)).toEqual([job.id]);
    expect(() => background.job("chat-b", job.id)).toThrow("no background job");

    native.end(job.id, { exitCode: 0, stopped: false });
    await vi.waitFor(() => expect(background.pending("chat-a")).toBe(1));

    expect(heard).toBe(1);
    expect(background.pending("chat-b")).toBe(0);
    expect(background.take("chat-a")).toBe(`[Background job ${job.id} ended with exit code 0 after 0 s] npm run build\nIts last output:\ncompiling\ndone`);
    expect(background.take("chat-a")).toBeNull();
  });

  it("says nothing about a job the agent stopped itself", async () => {
    const native = nativeJobs();
    const background = new AgentBackground(native.port);
    const job = await background.start("chat-a", "/work", "npm run dev");

    expect(await background.stop(job)).toBe(true);
    native.end(job.id, { exitCode: null, stopped: true });
    await Promise.resolve();

    expect(native.stopped).toEqual([job.id]);
    expect(background.pending("chat-a")).toBe(0);
  });

  it("brings a reminder back to its chat when it is due, and forgets it when disposed", () => {
    vi.useFakeTimers();
    const background = new AgentBackground(nativeJobs().port);

    background.ping("chat-a", 120, "check the download");
    background.ping("chat-a", 600, "never said");
    vi.advanceTimersByTime(120_000);

    expect(background.take("chat-a")).toBe("[Reminder you set 2 min ago] check the download");

    background.dispose();
    vi.advanceTimersByTime(600_000);

    expect(background.pending("chat-a")).toBe(0);
  });

  it("takes over a command the user's new message interrupted, and tells the agent once", async () => {
    const native = nativeJobs();
    const background = new AgentBackground(native.port, () => 0);

    native.running.add("run-interrupted");

    const job = await background.adopt("chat-moved", "/work", "npm test", "run-interrupted");

    expect(job?.command).toBe("npm test");
    expect(background.list("chat-moved").map((each) => each.id)).toEqual([job?.id]);
    expect(background.takeMoved("chat-moved")).toEqual([job]);
    expect(background.takeMoved("chat-moved")).toEqual([]);

    expect(await background.adopt("chat-moved", "/work", "npm test", "run-over")).toBeNull();
    expect(background.list("chat-moved")).toHaveLength(1);
  });

  it("tells the side panel every change and lists the reminders still to come", async () => {
    vi.useFakeTimers();
    const native = nativeJobs();
    let now = 1_000;
    const background = new AgentBackground(native.port, () => now);
    let changes = 0;

    background.watch(() => {
      changes += 1;
    });

    const job = await background.start("chat-panel", "/work", "npm run dev");
    background.ping("chat-panel", 60, "check the build");

    expect(changes).toBe(2);
    expect(background.remindersOf("chat-panel")).toEqual([expect.objectContaining({ note: "check the build", dueAt: 61_000 })]);
    expect(background.remindersOf("chat-other")).toEqual([]);

    await background.stop(job);
    expect(changes).toBe(3);

    now = 61_000;
    vi.advanceTimersByTime(60_000);

    expect(background.remindersOf("chat-panel")).toEqual([]);
    expect(background.pending("chat-panel")).toBe(1);
    expect(background.revision).toBeGreaterThanOrEqual(4);
  });
});
