import type { JSONRPCMessage, Transport } from "@modelcontextprotocol/client";

import type { McpServerConfig } from "@/Application/Mcp/Interfaces/McpServerConfig";
import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";

/** One JSON-RPC message per line over the program's stdio; closing ends the program and everything it started. */
export class NativeStdioTransport implements Transport
{
  /** Each transport gets its own native id, so a restarted server never meets its predecessor's lines. */
  private static started = 0;
  onclose?: () => void;
  onerror?: (error: Error) => void;
  onmessage?: (message: JSONRPCMessage) => void;
  private readonly port: Pick<WorkspacePort, "startLocalServer" | "sendToLocalServer" | "stopLocalServer">;
  private readonly launch: NonNullable<McpServerConfig["stdio"]>;
  private readonly id: string;
  private readonly name: string;
  private closed = false;

  constructor(port: Pick<WorkspacePort, "startLocalServer" | "sendToLocalServer" | "stopLocalServer">, config: McpServerConfig)
  {
    if (config.stdio === undefined) {
      throw new Error(`${config.displayName} is not a local server`);
    }

    NativeStdioTransport.started += 1;
    this.port = port;
    this.launch = config.stdio;
    this.name = config.displayName;
    this.id = `${config.id}#${NativeStdioTransport.started}`;
  }

  async start(): Promise<void>
  {
    await this.port.startLocalServer({ id: this.id, ...this.launch }, (event) => {
      if (event.kind === "message") {
        this.receive(event.line);
      } else if (event.kind === "log") {
        console.info(`[droppy] mcp ${this.name}: ${event.line}`);
      } else if (!this.closed) {
        this.closed = true;
        this.onerror?.(new Error(`${this.name} exited${event.code === null ? "" : ` with code ${event.code}`}`));
        this.onclose?.();
      }
    });
  }

  async send(message: JSONRPCMessage): Promise<void>
  {
    if (this.closed) {
      throw new Error(`${this.name} is not running`);
    }

    await this.port.sendToLocalServer(this.id, JSON.stringify(message));
  }

  async close(): Promise<void>
  {
    if (this.closed) {
      return;
    }

    this.closed = true;
    await this.port.stopLocalServer(this.id);
    this.onclose?.();
  }

  private receive(line: string): void
  {
    try {
      this.onmessage?.(JSON.parse(line) as JSONRPCMessage);
    } catch {
      // Non-JSON stdout is noise, not protocol.
      console.info(`[droppy] mcp ${this.name} (not JSON): ${line}`);
    }
  }
}
