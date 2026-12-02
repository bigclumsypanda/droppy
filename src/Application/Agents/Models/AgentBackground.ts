import type { WorkspaceJobEnd } from "@/Application/Ports/Interfaces/WorkspaceJobEnd";
import type { WorkspaceJobOutput } from "@/Application/Ports/Interfaces/WorkspaceJobOutput";
import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";

import { AGENT_BACKGROUND } from "../Config/AgentBackgroundConfig";
import type { AgentReminder } from "../Interfaces/AgentReminder";
import type { BackgroundJob } from "../Interfaces/BackgroundJob";
import { AgentReminders } from "./AgentReminders";

/**
 * Background jobs and reminders (`ping`), each of the chat it was started in. When one ends or comes due, a message waits
 * in that chat (`take`), sent once the chat is open and idle. A foreground command the user interrupted joins as it is
 * (`adopt`), and the agent is told so once.
 */
export class AgentBackground
{
  private readonly port: Pick<WorkspacePort, "startJob" | "readJob" | "stopJob" | "detachCommand">;
  private readonly now: () => number;
  private readonly jobs = new Map<string, BackgroundJob>();
  private readonly reminders: AgentReminders;
  private readonly waiting = new Map<string, string[]>();
  private readonly listeners = new Set<() => void>();
  private readonly watchers = new Set<() => void>();
  private revisionValue = 0;
  /** Not yet told to the agent. */
  private readonly moved = new Map<string, BackgroundJob[]>();
  private count = 0;

  constructor(port: Pick<WorkspacePort, "startJob" | "readJob" | "stopJob" | "detachCommand">, now: () => number = Date.now)
  {
    this.port = port;
    this.now = now;
    this.reminders = new AgentReminders(now, (reminder) => this.notify(reminder.chatId, `[Reminder you set ${AgentBackground.span(reminder.seconds)} ago] ${reminder.note}`));
  }

  /** Grows with every change (a view reads the lists again then). */
  get revision(): number
  {
    return this.revisionValue;
  }

  watch(listener: () => void): () => void
  {
    this.watchers.add(listener);

    return () => this.watchers.delete(listener);
  }

  /** Soonest first. */
  remindersOf(chatId: string): readonly AgentReminder[]
  {
    return this.reminders.list(chatId);
  }

  async start(chatId: string, cwd: string, command: string): Promise<BackgroundJob>
  {
    this.count += 1;
    const job: BackgroundJob = { id: `job${this.count}`, chatId, command, cwd, startedAt: this.now(), read: 0, ended: null };

    this.jobs.set(job.id, job);

    try {
      await this.port.startJob({ id: job.id, cwd, command }, (end) => void this.end(job, end));
    } catch (error) {
      this.jobs.delete(job.id);

      throw error;
    }

    this.changed();

    return job;
  }

  /** Its run answers at once with what it wrote so far. Null when it had already ended. */
  async adopt(chatId: string, cwd: string, command: string, runId: string): Promise<BackgroundJob | null>
  {
    this.count += 1;
    const job: BackgroundJob = { id: `job${this.count}`, chatId, command, cwd, startedAt: this.now(), read: 0, ended: null };

    this.jobs.set(job.id, job);

    if (!await this.port.detachCommand(runId, job.id, (end) => void this.end(job, end)).catch(() => false)) {
      this.jobs.delete(job.id);

      return null;
    }

    this.moved.set(chatId, [...(this.moved.get(chatId) ?? []), job]);
    this.changed();

    return job;
  }

  /** Taken: the agent is told once. */
  takeMoved(chatId: string): readonly BackgroundJob[]
  {
    const moved = this.moved.get(chatId) ?? [];

    this.moved.delete(chatId);

    return moved;
  }

  /** Latest first. */
  list(chatId: string): readonly BackgroundJob[]
  {
    return [...this.jobs.values()].filter((job) => job.chatId === chatId).reverse();
  }

  job(chatId: string, id: string): BackgroundJob
  {
    const job = this.jobs.get(id);

    if (job === undefined || job.chatId !== chatId) {
      throw new Error(`no background job '${id}' in this chat; job_output without an id lists them`);
    }

    return job;
  }

  /** Waits up to `waitSeconds` for something new or for its end, or until `signal` stops the wait. */
  async read(job: BackgroundJob, waitSeconds = 0, signal?: AbortSignal): Promise<WorkspaceJobOutput>
  {
    const until = this.now() + Math.min(waitSeconds, AGENT_BACKGROUND.maxWaitSeconds) * 1000;
    let output = await this.port.readJob(job.id, job.read);

    while (output.running && output.text.length === 0 && this.now() < until && signal?.aborted !== true) {
      await new Promise((resolve) => setTimeout(resolve, AGENT_BACKGROUND.waitStepMs));
      output = await this.port.readJob(job.id, job.read);
    }

    job.read = output.next;

    return output;
  }

  async stop(job: BackgroundJob): Promise<boolean>
  {
    const stopped = await this.port.stopJob(job.id);

    this.changed();

    return stopped;
  }

  ping(chatId: string, seconds: number, note: string): string
  {
    this.count += 1;
    const id = `ping${this.count}`;

    this.reminders.set(id, chatId, seconds, note);
    this.changed();

    return id;
  }

  pending(chatId: string): number
  {
    return this.waiting.get(chatId)?.length ?? 0;
  }

  /** As one message; null when none waits. */
  take(chatId: string): string | null
  {
    const messages = this.waiting.get(chatId) ?? [];

    this.waiting.delete(chatId);

    return messages.length === 0 ? null : messages.join("\n\n");
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }

  dispose(): void
  {
    for (const job of this.jobs.values()) {
      if (job.ended === null) {
        void this.port.stopJob(job.id).catch(() => undefined);
      }
    }

    this.reminders.clear();
    this.waiting.clear();
    this.changed();
  }

  private async end(job: BackgroundJob, end: WorkspaceJobEnd): Promise<void>
  {
    job.ended = end;
    this.changed();

    if (end.stopped) {
      return;
    }

    const tail = await this.port.readJob(job.id, 0).then((output) => output.text.trim().slice(-AGENT_BACKGROUND.endingChars)).catch(() => "");
    const how = end.exitCode === null ? "ended" : `ended with exit code ${end.exitCode}`;
    const took = AgentBackground.span((this.now() - job.startedAt) / 1000);

    this.notify(job.chatId, `[Background job ${job.id} ${how} after ${took}] ${job.command}${tail.length > 0 ? `\nIts last output:\n${tail}` : ""}`);
  }

  private static span(seconds: number): string
  {
    return seconds < 90 ? `${Math.round(seconds)} s` : `${Math.round(seconds / 60)} min`;
  }

  private notify(chatId: string, message: string): void
  {
    this.waiting.set(chatId, [...(this.waiting.get(chatId) ?? []), message]);
    this.changed();

    for (const listener of this.listeners) {
      listener();
    }
  }

  private changed(): void
  {
    this.revisionValue += 1;

    for (const watcher of this.watchers) {
      watcher();
    }
  }
}
