import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";

/** Its output, cut short, or how it failed. */
export class CommandOutput
{
  private static readonly TIMEOUT_SECONDS = 60;
  private static readonly MAX_CHARS = 20_000;

  static async of(port: Pick<WorkspacePort, "runCommand">, folder: string, command: string): Promise<string>
  {
    const result = await port.runCommand({ id: `prompt-command-${crypto.randomUUID()}`, cwd: folder, command, timeoutSeconds: CommandOutput.TIMEOUT_SECONDS });
    const output = result.output.length > CommandOutput.MAX_CHARS ? `${result.output.slice(0, CommandOutput.MAX_CHARS)}\n(cut)` : result.output;

    if (result.timedOut) {
      return `${output}\n(${command} timed out after ${CommandOutput.TIMEOUT_SECONDS} s)`;
    }

    return result.exitCode === 0 ? output : `${output}\n(${command} ended with exit code ${result.exitCode ?? "unknown"})`;
  }
}
