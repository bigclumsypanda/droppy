import type { SessionNotification } from "@agentclientprotocol/sdk/unstable";

import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";

import { ACP_START_TIMEOUT_MS, ACP_TOOL_SERVER } from "../Config/AcpAgentConfig";
import type { AcpAgentDefinition } from "../Interfaces/AcpAgentDefinition";
import type { AcpSessionOpening } from "../Interfaces/AcpSessionOpening";
import type { AcpHostState } from "../Types/AcpHostState";
import { AcpChoices } from "./AcpChoices";
import { AcpConnection } from "./AcpConnection";
import { AcpOwnServerList } from "./AcpOwnServerList";
import { AcpPermissionPolicy } from "./AcpPermissionPolicy";
import { AcpSessions } from "./AcpSessions";
import { AcpSurvey } from "./AcpSurvey";
import { AcpToolServer } from "./AcpToolServer";

/**
 * Started when ACP mode is switched on (or by the first turn), ended when it is switched off. One session per chat;
 * Droppy's tools are served to every session by one server.
 */
export class AcpAgentHost
{
  readonly tools = new AcpToolServer();
  readonly ownServers = new AcpOwnServerList(ACP_TOOL_SERVER);
  private readonly port: Pick<WorkspacePort, "startLocalServer" | "sendToLocalServer" | "stopLocalServer">;
  private readonly choose: () => Promise<AcpAgentDefinition>;
  private readonly isDisabled: (name: string) => boolean;
  private readonly folder: () => string | null;
  private agentValue: AcpAgentDefinition;
  private sessions: AcpSessions;
  private readonly listeners = new Set<() => void>();
  private connection: AcpConnection | null = null;
  private starting: Promise<AcpConnection> | null = null;
  private stateValue: AcpHostState = "off";
  private failureValue: string | null = null;
  private choicesValue = AcpChoices.none();
  private contextSize: number | null = null;

  constructor(parts: {
    readonly port: Pick<WorkspacePort, "startLocalServer" | "sendToLocalServer" | "stopLocalServer">;
    readonly agent: AcpAgentDefinition;
    /** Read at every start. */
    readonly choose: () => Promise<AcpAgentDefinition>;
    /** Read at every permission request. */
    readonly isDisabled: (name: string) => boolean;
    readonly folder: () => string | null;
  })
  {
    this.port = parts.port;
    this.agentValue = parts.agent;
    this.choose = parts.choose;
    this.isDisabled = parts.isDisabled;
    this.folder = parts.folder;
    this.sessions = new AcpSessions(parts.agent);
  }

  get agent(): AcpAgentDefinition
  {
    return this.agentValue;
  }

  get title(): string
  {
    return this.agentValue.title;
  }

  state(): AcpHostState
  {
    return this.stateValue;
  }

  failure(): string | null
  {
    return this.failureValue;
  }

  choices(): AcpChoices
  {
    return this.choicesValue;
  }

  contextWindow(): number | null
  {
    return this.contextSize;
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }

  /** Started once, however often it is asked meanwhile. */
  start(): Promise<AcpConnection>
  {
    if (this.connection?.running === true) {
      return Promise.resolve(this.connection);
    }

    this.starting ??= this.launch().finally(() => {
      this.starting = null;
    });

    return this.starting;
  }

  async stop(): Promise<void>
  {
    const connection = this.connection;

    this.connection = null;
    this.sessions.clear();
    this.tell("off", null);
    await connection?.close();
  }

  /**
   * What the old agent offered is forgotten at once, and a running agent goes straight to starting, never off between,
   * so the composer waits for the new agent's models instead of showing none or the old ones.
   */
  async repick(): Promise<void>
  {
    const running = this.connection !== null || this.starting !== null;

    this.choicesValue = AcpChoices.none();
    this.contextSize = null;

    if (!running) {
      this.tell(this.stateValue, this.failureValue);

      return;
    }

    this.tell("starting", null);
    // The old agent may still be starting: let it finish, then end it.
    await this.starting?.catch(() => undefined);
    const connection = this.connection;

    this.connection = null;
    this.sessions.clear();
    await connection?.close();
    await this.start();
  }

  async session(chat: string, opening: AcpSessionOpening): Promise<{ readonly connection: AcpConnection; readonly sessionId: string; readonly fresh: boolean }>
  {
    const connection = await this.start();
    const session = await this.sessions.session(connection, chat, opening);

    this.learn(session.choices);

    return { connection, sessionId: session.sessionId, fresh: session.fresh };
  }

  private async launch(): Promise<AcpConnection>
  {
    this.tell("starting", null);

    // The whole start, choosing the agent included, has its time: a hanging start never leaves the switch turning.
    let timer: ReturnType<typeof setTimeout> | undefined;

    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${this.agentValue.title} did not start in time`)), ACP_START_TIMEOUT_MS);
    });

    let opening: Promise<AcpConnection> | null = null;

    try {
      const agent = await Promise.race([this.choose(), late]);

      if (agent.id !== this.agentValue.id) {
        this.sessions = new AcpSessions(agent);
        this.choicesValue = AcpChoices.none();
        this.contextSize = null;
        this.ownServers.clear();
      }

      this.agentValue = agent;
      opening = AcpConnection.open(this.port, agent, { cwd: this.folder(), tools: this.tools, permissions: () => new AcpPermissionPolicy(this.isDisabled) });

      const connection = await Promise.race([opening, late]);

      connection.onExit((code) => {
        if (this.connection === connection) {
          this.connection = null;
          this.sessions.clear();
          this.tell("failed", `${agent.title} stopped${code === null ? "" : ` (exit code ${code})`}`);
        }
      });

      connection.observe((notification) => this.heard(notification));
      connection.onOwnServers((servers) => this.ownServers.heard(servers));

      this.connection = connection;
      this.tell("on", null);
      void AcpSurvey.run(connection, agent, this.folder()).then((choices) => choices !== null && this.learn(choices));

      return connection;
    } catch (error) {
      void opening?.then((connection) => connection.close(), () => undefined);
      this.tell("failed", error instanceof Error ? error.message : String(error));

      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  private heard(notification: SessionNotification): void
  {
    const update = notification.update;

    if (update.sessionUpdate === "config_option_update") {
      this.sessions.updated(notification.sessionId, update.configOptions);
      this.learn(AcpChoices.of(update.configOptions));
    } else if (update.sessionUpdate === "usage_update" && update.size > 0 && update.size !== this.contextSize) {
      this.contextSize = update.size;
      this.tell(this.stateValue, this.failureValue);
    }
  }

  private learn(choices: AcpChoices): void
  {
    if (choices.get("model") === null && choices.get("effort") === null) {
      return;
    }

    this.choicesValue = choices;
    this.tell(this.stateValue, this.failureValue);
  }

  private tell(state: AcpHostState, failure: string | null): void
  {
    this.stateValue = state;
    this.failureValue = failure;

    for (const listener of this.listeners) {
      listener();
    }
  }
}
