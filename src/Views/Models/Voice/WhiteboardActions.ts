import type { McpServerRuntimeState } from "@/Application/Mcp/Interfaces/McpServerRuntimeState";

import { WHITEBOARD_ACTION_CONFIG } from "./Config/WhiteboardActionConfig";
import type { WhiteboardActionRun } from "./Interfaces/WhiteboardActionRun";
import type { WhiteboardActionsOptions } from "./Interfaces/WhiteboardActionsOptions";

/**
 * Each button acts only when pressed: run the command in the chat's folder, open an https page, or sign in to an MCP
 * server. Each answers with the message that tells the agent what came of it, sent as the user's next message.
 */
export class WhiteboardActions
{
  private readonly options: WhiteboardActionsOptions;

  constructor(options: WhiteboardActionsOptions)
  {
    this.options = options;
  }

  /** How a reopened chat knows the block was done. */
  static said(message: string): string
  {
    return message.split("\n", 1)[0] ?? "";
  }

  async run(command: string, id: string): Promise<WhiteboardActionRun>
  {
    const { folder } = await this.options.place();
    const result = await this.options.port.runCommand({ id, cwd: folder, command, timeoutSeconds: WHITEBOARD_ACTION_CONFIG.timeoutSeconds });
    const output = result.output.trimEnd().slice(-WHITEBOARD_ACTION_CONFIG.outputChars);
    const ended = WhiteboardActions.ended(result);

    return {
      exitCode: result.exitCode,
      timedOut: result.timedOut,
      cancelled: result.cancelled,
      output,
      message: WhiteboardActions.ranMessage(command, ended, output),
    };
  }

  /**
   * One short line of output stays in the bracket, which reads as one line where the request is shown; more goes under
   * it.
   */
  private static ranMessage(command: string, ended: string, output: string): string
  {
    if (output.length === 0) {
      return `[I ran \`${command}\` from the block: ${ended}, no output]`;
    }

    if (!output.includes("\n") && output.length <= WHITEBOARD_ACTION_CONFIG.inlineOutputChars) {
      return `[I ran \`${command}\` from the block: ${ended}, output: ${output}]`;
    }

    return `[I ran \`${command}\` from the block: ${ended}]\n\`\`\`\n${output}\n\`\`\``;
  }

  private static ended(result: { readonly cancelled: boolean; readonly timedOut: boolean; readonly exitCode: number | null }): string
  {
    if (result.cancelled) {
      return "stopped by the user";
    }

    return result.timedOut ? `timed out after ${WHITEBOARD_ACTION_CONFIG.timeoutSeconds} s` : `exit code ${result.exitCode ?? "unknown"}`;
  }

  stop(id: string): void
  {
    void this.options.port.cancelCommand(id).catch(() => undefined);
  }

  /** Refused unless it is https. */
  open(url: string): Promise<void>
  {
    return /^https:\/\//iu.test(url) ? this.options.openLink(url) : Promise.reject(new Error("only https links open"));
  }

  static opened(url: string, title: string | null): string
  {
    return `[I opened ${url} and did it${title === null ? "" : `: ${title}`}]`;
  }

  async signIn(name: string): Promise<string>
  {
    const server = await this.server(name);

    if (server === null) {
      return `[There is no MCP server named ${name} in .mcp.json, or it is switched off]`;
    }

    await this.options.mcp.reconnect(server.serverId);

    const after = this.options.mcp.snapshot().servers.find((candidate) => candidate.serverId === server.serverId) ?? server;

    if (after.status === "connected") {
      return `[I signed in to the MCP server ${name}: connected, ${after.registeredToolCount} tools]`;
    }

    return `[Signing in to the MCP server ${name} did not work: ${after.message ?? after.status}]`;
  }

  /** Waits a few seconds for a server just written to `.mcp.json` to be read. */
  private server(name: string): Promise<McpServerRuntimeState | null>
  {
    const find = (): McpServerRuntimeState | null => this.options.mcp.snapshot().servers.find((server) => server.displayName === name) ?? null;
    const found = find();

    if (found !== null) {
      return Promise.resolve(found);
    }

    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        unsubscribe();
        resolve(find());
      }, WHITEBOARD_ACTION_CONFIG.serverWaitMs);

      const unsubscribe = this.options.mcp.subscribe(() => {
        const server = find();

        if (server !== null) {
          clearTimeout(timer);
          unsubscribe();
          resolve(server);
        }
      });

      // Listening first: the folder read again may answer at once.
      this.options.refresh();
    });
  }
}
