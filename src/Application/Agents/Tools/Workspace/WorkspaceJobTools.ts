import { AGENT_BACKGROUND } from "../../Config/AgentBackgroundConfig";
import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import type { AgentBackground } from "../../Models/AgentBackground";
import { AgentToolValidation } from "../AgentToolValidation";
import { WorkspaceToolSupport } from "./WorkspaceToolSupport";

/** A job's end and a reminder come back as a message in the chat, so the agent goes on with something else meanwhile. */
export class WorkspaceJobTools
{
  private readonly support: WorkspaceToolSupport;
  private readonly background: AgentBackground;
  private readonly chatId: string;

  constructor(support: WorkspaceToolSupport, background: AgentBackground, chatId: string)
  {
    this.support = support;
    this.background = background;
    this.chatId = chatId;
  }

  create(): readonly DroppyBoundTool[]
  {
    return [this.output(), this.stop(), this.ping()];
  }

  async start(cwd: string, command: string): Promise<string>
  {
    const job = await this.background.start(this.chatId, cwd, command);

    return `Started ${job.id} in the background in ${await this.support.shown(
      cwd,
    )}. Go on with other work or end your turn: a message tells you when it ends. Read what it writes with job_output, stop it with job_stop.`;
  }

  /** False when it already ended. */
  async adopt(cwd: string, command: string, runId: string): Promise<boolean>
  {
    return await this.background.adopt(this.chatId, cwd, command, runId) !== null;
  }

  private output(): DroppyBoundTool
  {
    return this.support.bind(
      AgentToolValidation.defineReadTool({
        name: "job_output",
        description:
          `Read what a background job (run_command with background) wrote since you last read it, and whether it still runs. wait_seconds (up to ${AGENT_BACKGROUND.maxWaitSeconds}) waits for new output or its end first, e.g. for a server to say it is ready. Without id: the chat's jobs.`,
        inputSchema: AgentToolValidation.objectSchema({ id: { type: "string" }, wait_seconds: { type: "integer", minimum: 0, maximum: AGENT_BACKGROUND.maxWaitSeconds } }, []),
        validateFields: (input) => WorkspaceToolSupport.text(input["id"], "id", false),
      }),
      async (input, context) => {
        if (typeof input["id"] !== "string") {
          const jobs = this.background.list(this.chatId);
          const lines = jobs.map((job) => `${job.id}: ${job.ended === null ? "running" : `ended (exit code ${job.ended.exitCode ?? "none"})`} — ${job.command}`);

          return { ok: true, summary: lines.join("\n") || "No background jobs in this chat." };
        }

        const job = this.background.job(this.chatId, input["id"]);
        // A message for the agent ends the wait at once: it reads what came so far.
        const output = await this.background.read(job, Number(input["wait_seconds"] ?? 0), context.signal);
        const state = output.running ? "still running" : `ended (exit code ${output.exitCode ?? "none"})`;
        const skipped = output.skipped > 0 ? `\n(${output.skipped} older bytes were not kept)` : "";
        const text = output.text.trim().slice(-AGENT_BACKGROUND.readChars);

        return { ok: true, summary: `${job.id} ${state}.${skipped}\n${text || "(nothing new)"}` };
      },
    );
  }

  private stop(): DroppyBoundTool
  {
    return this.support.bind(
      AgentToolValidation.defineTool({
        name: "job_stop",
        description: "Stop a background job, with everything it started.",
        inputSchema: AgentToolValidation.objectSchema({ id: { type: "string" } }, ["id"]),
        validateFields: (input) => WorkspaceToolSupport.text(input["id"], "id"),
      }),
      async (input) => {
        const job = this.background.job(this.chatId, String(input["id"]));
        const stopped = await this.background.stop(job);

        return { ok: true, summary: stopped ? `${job.id} stopped.` : `${job.id} was not running.` };
      },
    );
  }

  private ping(): DroppyBoundTool
  {
    const [shortest, longest] = AGENT_BACKGROUND.pingSeconds;

    return this.support.bind(
      AgentToolValidation.defineTool({
        name: "ping",
        description:
          `Remind yourself of something later: after in_seconds (${shortest} to ${longest}) a message with your note comes back in this chat and you go on from there, e.g. "check whether the download finished". Meanwhile end your turn or do other work; do not wait in a loop.`,
        inputSchema: AgentToolValidation.objectSchema({
          in_seconds: { type: "integer", minimum: shortest, maximum: longest },
          note: { type: "string", description: "What to do or check then, in a sentence." },
        }, ["in_seconds", "note"]),
        validateFields: (input) => WorkspaceToolSupport.text(input["note"], "note"),
      }),
      (input) => {
        const seconds = Math.min(longest, Math.max(shortest, Number(input["in_seconds"])));
        const id = this.background.ping(this.chatId, seconds, String(input["note"]));

        return Promise.resolve({ ok: true, summary: `Reminder ${id} set for ${seconds} s from now.` });
      },
    );
  }
}
