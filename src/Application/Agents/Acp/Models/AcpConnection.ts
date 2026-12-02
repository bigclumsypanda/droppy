import {
  client,
  type ClientConnection,
  type ContentBlock,
  McpOverAcpProvider,
  type McpServerRegistration,
  methods,
  type NewSessionRequest,
  type NewSessionResponse,
  type PromptResponse,
  PROTOCOL_VERSION,
  type SessionConfigOption,
  type SessionNotification,
} from "@agentclientprotocol/sdk/unstable";

import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";

import { ACP_STEER_METHOD, ACP_TOOL_SERVER } from "../Config/AcpAgentConfig";
import type { AcpAgentDefinition } from "../Interfaces/AcpAgentDefinition";
import type { AcpAgentServer } from "../Interfaces/AcpAgentServer";
import type { AcpLaunch } from "../Interfaces/AcpLaunch";
import { AcpChannel } from "./AcpChannel";
import type { AcpPermissionPolicy } from "./AcpPermissionPolicy";
import type { AcpToolServer } from "./AcpToolServer";

/**
 * Permission requests are answered by the user's switches; Droppy's tools are served over the same connection. The
 * agent keeps each session's conversation itself.
 */
export class AcpConnection
{
  private static readonly EVERY = "*";
  private readonly channel: AcpChannel;
  private readonly connection: ClientConnection;
  private readonly tools: McpServerRegistration;
  private readonly listeners: Map<string, (notification: SessionNotification) => void>;
  private readonly servers: { listener: ((servers: readonly AcpAgentServer[]) => void) | null };
  /** The ACP steering extension, `_session/steering`. */
  readonly steers: boolean;

  private constructor(
    channel: AcpChannel,
    connection: ClientConnection,
    tools: McpServerRegistration,
    listeners: Map<string, (notification: SessionNotification) => void>,
    servers: { listener: ((servers: readonly AcpAgentServer[]) => void) | null },
    steers: boolean,
  )
  {
    this.steers = steers;
    this.channel = channel;
    this.connection = connection;
    this.tools = tools;
    this.listeners = listeners;
    this.servers = servers;
  }

  /** Tries each way to start until one starts and answers (a missing program, or one that ends at once, gives way). */
  static async open(
    port: Pick<WorkspacePort, "startLocalServer" | "sendToLocalServer" | "stopLocalServer">,
    agent: AcpAgentDefinition,
    parts: { readonly cwd: string | null; readonly tools: AcpToolServer; readonly permissions: () => AcpPermissionPolicy },
  ): Promise<AcpConnection>
  {
    const failures: string[] = [];

    for (const launch of agent.launches) {
      try {
        return await AcpConnection.openWith(port, agent, launch, parts);
      } catch (error) {
        failures.push(`${launch.command}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    throw new Error(failures.length === 0 ? `${agent.title} is not installed on this computer` : `${agent.title} could not start (${failures.join("; ")})`);
  }

  private static async openWith(
    port: Pick<WorkspacePort, "startLocalServer" | "sendToLocalServer" | "stopLocalServer">,
    agent: AcpAgentDefinition,
    launch: AcpLaunch,
    parts: { readonly cwd: string | null; readonly tools: AcpToolServer; readonly permissions: () => AcpPermissionPolicy },
  ): Promise<AcpConnection>
  {
    const channel = await AcpChannel.open(port, agent, launch, parts.cwd);
    const provider = new McpOverAcpProvider();
    const listeners = new Map<string, (notification: SessionNotification) => void>();
    const servers: { listener: ((servers: readonly AcpAgentServer[]) => void) | null } = { listener: null };

    let app = client({ name: "droppy" })
      .onNotification(methods.client.session.update, ({ params }) => {
        listeners.get(params.sessionId)?.(params);
        listeners.get(AcpConnection.EVERY)?.(params);
      })
      .onRequest(methods.client.session.requestPermission, ({ params }) => parts.permissions().decide(params))
      .onRequest(methods.client.mcp.message, provider.handleRequest);

    // ACP has no way to ask for the agent's own MCP servers; some agents tell them in a notification of their own.
    const own = agent.ownServers;

    if (own !== null) {
      app = app.onNotification(own.notification, (params: unknown) => params, ({ params }) => {
        const told = own.read(params);

        if (told !== null) {
          servers.listener?.(told);
        }
      });
    }

    const connection = app.connect(channel.stream);
    const exited = new Promise<never>((_, reject) => channel.onExit((code) => reject(new Error(`it ended${code === null ? "" : ` with code ${code}`}`))));

    channel.onExit(() => connection.close());

    let introduced: unknown;

    try {
      introduced = await Promise.race([
        connection.agent.request(methods.agent.initialize, {
          protocolVersion: PROTOCOL_VERSION,
          // Files and commands are the agent's own work: Droppy offers neither, only its tools over MCP.
          clientCapabilities: {},
          clientInfo: { name: "droppy", title: "Droppy", version: "0.1.0" },
        }),
        exited,
      ]);
    } catch (error) {
      await channel.close();

      throw error;
    }

    const tools = provider.registerServer(connection.agent, { name: ACP_TOOL_SERVER, handler: parts.tools.adapter.handler });

    return new AcpConnection(channel, connection, tools, listeners, servers, AcpConnection.steering(introduced));
  }

  onOwnServers(listener: (servers: readonly AcpAgentServer[]) => void): void
  {
    this.servers.listener = listener;
  }

  get running(): boolean
  {
    return this.channel.running;
  }

  onExit(listener: (code: number | null) => void): void
  {
    this.channel.onExit(listener);
  }

  /** Droppy's `instructions` go after the agent's own; `meta` keeps the agent's own tools out. */
  async openSession(cwd: string, instructions: string, meta: Readonly<Record<string, unknown>>): Promise<{ readonly sessionId: string; readonly options: readonly SessionConfigOption[] }>
  {
    const opened = await this.connection.agent.request<NewSessionResponse, NewSessionRequest>(methods.agent.session.new, {
      cwd,
      mcpServers: [this.tools.declaration],
      systemPrompt: { mode: "append", content: [{ type: "text", text: instructions }] },
      ...(Object.keys(meta).length === 0 ? {} : { _meta: { ...meta } }),
    });

    return { sessionId: opened.sessionId, options: opened.configOptions ?? [] };
  }

  /** Returns the session's options as the agent tells them after (another model can bring other ones). */
  async choose(sessionId: string, configId: string, value: string): Promise<readonly SessionConfigOption[] | null>
  {
    const answer: unknown = await this.connection.agent.request(methods.agent.session.setConfigOption, { sessionId, configId, value });

    return AcpConnection.optionsOf(answer);
  }

  private static optionsOf(answer: unknown): readonly SessionConfigOption[] | null
  {
    if (typeof answer !== "object" || answer === null || !("configOptions" in answer) || !Array.isArray(answer.configOptions)) {
      return null;
    }

    return answer.configOptions as readonly SessionConfigOption[];
  }

  listen(sessionId: string, listener: (notification: SessionNotification) => void): () => void
  {
    this.listeners.set(sessionId, listener);

    return () => {
      if (this.listeners.get(sessionId) === listener) {
        this.listeners.delete(sessionId);
      }
    };
  }

  observe(listener: (notification: SessionNotification) => void): void
  {
    this.listeners.set(AcpConnection.EVERY, listener);
  }

  /** Resolves when the agent ended the turn. */
  prompt(sessionId: string, prompt: readonly ContentBlock[]): Promise<PromptResponse>
  {
    return this.connection.agent.request(methods.agent.session.prompt, { sessionId, prompt: [...prompt] });
  }

  /**
   * The agent stops what it is generating; a call it is making goes on. False when no turn runs, so the message goes as
   * a prompt of its own.
   */
  async steer(sessionId: string, prompt: readonly ContentBlock[]): Promise<boolean>
  {
    const answer = await this.connection.agent.request<{ readonly outcome?: unknown }, Readonly<Record<string, unknown>>>(ACP_STEER_METHOD, {
      sessionId,
      prompt: [...prompt],
      _meta: { steering: { idleBehavior: "promptRequired" } },
    });

    return answer.outcome === "injected";
  }

  private static steering(introduced: unknown): boolean
  {
    const meta = (introduced as { readonly _meta?: { readonly steering?: { readonly supported?: unknown } } } | undefined)?._meta;

    return meta?.steering?.supported === true;
  }

  /** For Droppy's own sessions (one that only asked what the agent offers), so they stay out of the agent's history. */
  async forget(sessionId: string): Promise<void>
  {
    await this.connection.agent.request(methods.agent.session.delete, { sessionId }).catch(() => undefined);
  }

  /** Its prompt then ends as cancelled. */
  async cancel(sessionId: string): Promise<void>
  {
    await this.connection.agent.notify(methods.agent.session.cancel, { sessionId }).catch(() => undefined);
  }

  async close(): Promise<void>
  {
    await this.tools.dispose().catch(() => undefined);
    this.connection.close();
    await this.channel.close();
  }
}
