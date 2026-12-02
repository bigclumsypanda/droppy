import type { AnyMessage, Stream } from "@agentclientprotocol/sdk/unstable";

import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";

import type { AcpAgentDefinition } from "../Interfaces/AcpAgentDefinition";
import type { AcpLaunch } from "../Interfaces/AcpLaunch";

/** One JSON-RPC message per line over the program's stdio; stderr goes to the log, exit ends the stream. */
export class AcpChannel
{
  /** Each channel gets its own native id, so a restarted agent never meets its predecessor's lines. */
  private static opened = 0;
  readonly stream: Stream;
  private readonly port: Pick<WorkspacePort, "startLocalServer" | "sendToLocalServer" | "stopLocalServer">;
  private readonly id: string;
  private readonly title: string;
  private incoming: ReadableStreamDefaultController<AnyMessage> | null = null;
  private exited = false;
  private readonly exits = new Set<(code: number | null) => void>();

  private constructor(port: Pick<WorkspacePort, "startLocalServer" | "sendToLocalServer" | "stopLocalServer">, agent: Pick<AcpAgentDefinition, "id" | "title">)
  {
    AcpChannel.opened += 1;
    this.port = port;
    this.title = agent.title;
    this.id = `acp:${agent.id}#${AcpChannel.opened}`;

    this.stream = {
      readable: new ReadableStream<AnyMessage>({ start: (controller) => void (this.incoming = controller) }),
      writable: new WritableStream<AnyMessage>({ write: (message) => this.send(message) }),
    };
  }

  static async open(
    port: Pick<WorkspacePort, "startLocalServer" | "sendToLocalServer" | "stopLocalServer">,
    agent: Pick<AcpAgentDefinition, "id" | "title">,
    launch: AcpLaunch,
    cwd: string | null,
  ): Promise<AcpChannel>
  {
    const channel = new AcpChannel(port, agent);

    await port.startLocalServer({ id: channel.id, command: launch.command, args: launch.args, env: launch.env, cwd }, (event) => {
      if (event.kind === "message") {
        channel.receive(event.line);
      } else if (event.kind === "log") {
        console.info(`[droppy] acp ${agent.title}: ${event.line}`);
      } else {
        channel.ended(event.code);
      }
    });

    return channel;
  }

  get running(): boolean
  {
    return !this.exited;
  }

  /** At once when it already ended. */
  onExit(listener: (code: number | null) => void): void
  {
    this.exits.add(listener);
  }

  async close(): Promise<void>
  {
    if (this.exited) {
      return;
    }

    await this.port.stopLocalServer(this.id).catch(() => undefined);
    this.ended(null);
  }

  private async send(message: AnyMessage): Promise<void>
  {
    if (this.exited) {
      throw new Error(`${this.title} is not running`);
    }

    await this.port.sendToLocalServer(this.id, JSON.stringify(message));
  }

  private receive(line: string): void
  {
    try {
      this.incoming?.enqueue(JSON.parse(line) as AnyMessage);
    } catch {
      console.info(`[droppy] acp ${this.title} (not JSON): ${line}`);
    }
  }

  private ended(code: number | null): void
  {
    if (this.exited) {
      return;
    }

    this.exited = true;

    try {
      this.incoming?.close();
    } catch {
      // Already closed by the library.
    }

    for (const listener of this.exits) {
      listener(code);
    }
  }
}
