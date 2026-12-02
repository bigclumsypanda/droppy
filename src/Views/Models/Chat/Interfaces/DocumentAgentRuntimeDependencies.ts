import type { AgentPersona } from "@/Application/Agents/Interfaces/AgentPersona";
import type { AgentProjectResources } from "@/Application/Agents/Interfaces/AgentProjectResources";
import type { AppSettingsSource } from "@/Application/Agents/Interfaces/AppSettingsSource";
import type { ProjectFileToolDependencies } from "@/Application/Agents/Interfaces/ProjectFileToolDependencies";
import type { ProjectRunContext } from "@/Application/Agents/Interfaces/ProjectRunContext";
import type { PromptCommand } from "@/Application/Agents/Interfaces/PromptCommand";
import type { AgentBackground } from "@/Application/Agents/Models/AgentBackground";
import type { ConversationNotes } from "@/Application/Agents/Models/ConversationNotes";
import type { ExperimentalAgentFeatures } from "@/Application/Agents/Models/ExperimentalAgentFeatures";
import type { Observer } from "@/Application/Agents/Models/Observer";
import type { PiAgentTool } from "@/Application/Agents/Pi/Types/PiAgentTool";
import type { WorkspaceToolDependencies } from "@/Application/Agents/Tools/Workspace/WorkspaceToolDependencies";
import type { ChatAttachmentSourceRecord } from "@/Application/Persistence/Interfaces/ChatAttachmentSourceRecord";
import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";

export interface DocumentAgentRuntimeDependencies
{
  readonly bridge: NativeBridge;
  /**
   * `null` means no project is active and a run refuses to start; otherwise the runner captures an immutable
   * `AgentRunScope` at turn start and binds every tool to that project.
   */
  readonly getProjectRunContext: () => ProjectRunContext | null;
  readonly getProjectAgentResources?: (projectId: string) => Promise<AgentProjectResources | null>;
  /**
   * Read at turn start (after lost servers had a moment to come back), so a tool-list change affects only the next run.
   * A server the project switched off for new chats is left out unless the chat was already told about the tool (`kept`).
   */
  readonly getProjectMcpTools?: (projectId: string, kept?: (toolName: string) => boolean) => Promise<readonly PiAgentTool[]>;
  /** An ACP agent that reads the same servers keeps them out too. */
  readonly mutedMcpServerNames?: () => readonly string[];
  readonly conversationNotes?: ConversationNotes;
  readonly observer?: Observer;
  /** Read at turn start. */
  readonly experiments?: ExperimentalAgentFeatures;
  /** Read at every turn and every call. */
  readonly disabledTools?: () => ReadonlySet<string>;
  /** Built-in skills the user switched off; read at every turn and every call. */
  readonly skillsOff?: () => readonly string[];
  /** What `read_settings` reports while Droppy's guide is on. Absent: no such tool. */
  readonly settings?: AppSettingsSource;
  /**
   * The prepared prompts a message may name as `/name` (Droppy's own and the folder's), the chat's folder for
   * `${path}`, and how a `` !`command` `` of one runs (null: not at all).
   */
  readonly promptCommands?: () => {
    readonly commands: readonly PromptCommand[];
    readonly folder: string;
    readonly shell: ((command: string) => Promise<string>) | null;
  };
  /** Read at every turn, for that turn's chat: each chat may wear its own companion preset. */
  readonly persona?: (chatId: string) => Promise<AgentPersona>;
  /** Read at every request. */
  readonly pictures?: () => number;
  /** Wall clock, ms: the last word heard or caption shown; now while it talks. Absent: from its `say` calls. */
  readonly voiceQuietSince?: () => number;
  readonly getProjectFileTools?: () => ProjectFileToolDependencies | null;
  readonly getWorkspaceTools?: () => { readonly tools: WorkspaceToolDependencies; readonly windows: boolean; readonly desktop?: DesktopPort; readonly background?: AgentBackground } | null;
  /** Absent: the chat agent gets no attachment tools. */
  readonly loadChatAttachmentSource?: (chatId: string, attachmentId: string) => Promise<ChatAttachmentSourceRecord | null>;
}
