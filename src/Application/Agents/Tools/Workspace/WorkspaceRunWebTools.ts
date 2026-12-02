import { WORKSPACE_TOOL_CONFIG } from "../../Config/WorkspaceToolConfig";
import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import { AgentToolValidation } from "../AgentToolValidation";
import type { WorkspaceJobTools } from "./WorkspaceJobTools";
import { WorkspaceToolSupport } from "./WorkspaceToolSupport";

export class WorkspaceRunWebTools
{
  private readonly support: WorkspaceToolSupport;
  private readonly shell: string;
  private readonly jobs: WorkspaceJobTools | null;
  private runs = 0;

  constructor(support: WorkspaceToolSupport, windows: boolean, jobs: WorkspaceJobTools | null = null)
  {
    this.support = support;
    this.shell = windows ? "PowerShell 5.1 (Windows)" : "sh";
    this.jobs = jobs;
  }

  create(): readonly DroppyBoundTool[]
  {
    return [this.run(), this.search(), this.fetch(), this.download()];
  }

  private run(): DroppyBoundTool
  {
    return this.support.bind(
      AgentToolValidation.defineTool({
        name: "run_command",
        description:
          `Run a command line in ${this.shell} in the chat's folder (or cwd). Output is stdout and stderr together, its middle cut when long. No input can be typed: use non-interactive flags. Default timeout 120 s.${
            this.jobs === null ? "" : " background: true starts it and answers at once (a server, a long build): it runs on, job_output reads it, and a message tells you when it ends."
          }`,
        inputSchema: AgentToolValidation.objectSchema({
          command: { type: "string" },
          cwd: { type: "string", description: "Folder to run in, relative or absolute." },
          timeout_seconds: { type: "integer", minimum: 1, maximum: 1800 },
          ...(this.jobs === null ? {} : { background: { type: "boolean", description: "Run it in the background and go on." } }),
        }, ["command"]),
        validateFields: (input) => WorkspaceToolSupport.text(input["command"], "command") ?? WorkspaceToolSupport.text(input["cwd"], "cwd", false),
      }),
      async (input, context) => {
        if (input["background"] === true && this.jobs !== null) {
          return { ok: true, summary: await this.jobs.start(await this.support.path(input["cwd"]), String(input["command"])) };
        }

        this.runs += 1;
        const id = `run-${Date.now()}-${this.runs}`;
        const cwd = await this.support.path(input["cwd"]);
        const command = String(input["command"]);

        // Stopped, it ends; interrupted by the user's new message, it goes on in the background instead.
        const stop = (): void => {
          if (context.interrupted?.() === true && this.jobs !== null) {
            void this.jobs.adopt(cwd, command, id).then((moved) => moved || this.support.port.cancelCommand(id));

            return;
          }

          void this.support.port.cancelCommand(id);
        };

        context.signal?.addEventListener("abort", stop, { once: true });

        try {
          const result = await this.support.port.runCommand({ id, cwd, command, timeoutSeconds: Number(input["timeout_seconds"] ?? 120) });

          if (result.detached !== null) {
            const output = result.output.trim() || "(no output)";

            return {
              ok: true,
              summary:
                `Moved to the background as ${result.detached}: the user's new message interrupted the turn while it ran, so it was not stopped. job_output reads it, job_stop ends it, and a message tells you when it ends. Output so far:\n${output}`,
            };
          }

          const ending = WorkspaceRunWebTools.ending(result);

          return { ok: true, summary: `${ending}\n${result.output.trim() || "(no output)"}` };
        } finally {
          context.signal?.removeEventListener("abort", stop);
        }
      },
    );
  }

  private search(): DroppyBoundTool
  {
    return this.support.bind(
      AgentToolValidation.defineReadTool({
        name: "web_search",
        description: "Search the web (several engines, asked in turn); gives titles, links and snippets, and which engine answered. Read a result with web_fetch.",
        inputSchema: AgentToolValidation.objectSchema({ query: { type: "string" }, count: { type: "integer", minimum: 1, maximum: 20 } }, ["query"]),
        validateFields: (input) => WorkspaceToolSupport.text(input["query"], "query"),
      }),
      async (input, context) => {
        const answer = await this.support.web.search(String(input["query"]), Number(input["count"] ?? 8), context.signal);
        const lines = answer.results.map((result, index) => `${index + 1}. ${result.title}\n   ${result.url}\n   ${result.snippet}`);
        const engines = answer.answeredBy.join(" and ");
        // Every engine refusing is said, not thrown: an error would be retried word for word.
        let found = lines.length > 0 ? `${lines.join("\n")}\n(from ${engines})` : "";

        if (lines.length === 0 && !answer.unavailable) {
          found = `Nothing found (${engines} found no results).`;
        }

        return { ok: true, summary: [found, answer.note ?? ""].filter((part) => part !== "").join("\n\n") };
      },
    );
  }

  private fetch(): DroppyBoundTool
  {
    return this.support.bind(
      AgentToolValidation.defineReadTool({
        name: "web_fetch",
        description:
          `Read a web page as Markdown (its main text), a PDF's text, or a text/JSON link as it is. Long pages come in parts of ${WORKSPACE_TOOL_CONFIG.pageChars} characters: pass offset to go on (the same reading, not the page again).`,
        inputSchema: AgentToolValidation.objectSchema({ url: { type: "string" }, offset: { type: "integer", minimum: 0 } }, ["url"]),
        validateFields: (input) => WorkspaceToolSupport.text(input["url"], "url"),
      }),
      async (input, context) => {
        const page = await this.support.web.read(String(input["url"]), context.signal);
        const offset = Number(input["offset"] ?? 0);
        const end = offset + WORKSPACE_TOOL_CONFIG.pageChars;
        const part = page.markdown.slice(offset, end);
        const next = end < page.markdown.length ? `\n\n(${page.markdown.length} characters; continue with offset ${end})` : "";

        const moved = page.url === String(input["url"]) ? "" : `(from ${page.url})\n\n`;
        const note = page.note === null ? "" : `\n\n(${page.note})`;

        return { ok: true, summary: `${page.title === "" ? "" : `# ${page.title}\n\n`}${moved}${part}${next}${note}` };
      },
    );
  }

  private download(): DroppyBoundTool
  {
    return this.support.bind(
      AgentToolValidation.defineTool({
        name: "download_file",
        description: "Download a link to a file (relative to the chat's folder, or absolute); missing folders are made.",
        inputSchema: AgentToolValidation.objectSchema({ url: { type: "string" }, path: { type: "string" } }, ["url", "path"]),
        validateFields: (input) => WorkspaceToolSupport.text(input["url"], "url") ?? WorkspaceToolSupport.text(input["path"], "path"),
      }),
      async (input, context) => {
        const path = await this.support.path(input["path"]);
        const file = await this.support.web.download(String(input["url"]), context.signal);
        await this.support.port.writeWorkspaceBytes(path, file.bytes);

        return { ok: true, summary: `Saved ${await this.support.shown(path)} (${file.bytes.length} bytes, ${file.contentType || "unknown type"}).` };
      },
    );
  }

  private static ending(result: { readonly timedOut: boolean; readonly cancelled: boolean; readonly exitCode: number | null }): string
  {
    if (result.timedOut) {
      return "timed out";
    }

    return result.cancelled ? "cancelled" : `exit code ${result.exitCode ?? "none"}`;
  }
}
