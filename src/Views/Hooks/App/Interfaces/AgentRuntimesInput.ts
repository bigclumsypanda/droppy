import type { RefObject } from "react";

import type { AgentPersona } from "@/Application/Agents/Interfaces/AgentPersona";
import type { AgentRecognizer } from "@/Application/Agents/Interfaces/AgentRecognizer";
import type { ScopedChatStore } from "@/Application/Chat/Persistence/ScopedChatStore";
import type { McpServices } from "@/Application/Mcp/Interfaces/McpServices";
import type { AgentLibraryRepository } from "@/Application/Persistence/Interfaces/AgentLibraryRepository";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import type { SpeechPreference } from "@/Application/Preferences/Interfaces/SpeechPreference";
import type { ProjectLibrary } from "@/Application/Projects/Library/Interfaces/ProjectLibrary";
import type { PiAppRuntime } from "@/Application/Providers/Pi/Interfaces/PiAppRuntime";
import type { WebAccess } from "@/Application/Workspace/Interfaces/WebAccess";
import type { WorkspaceFilesController } from "@/Views/Hooks/Files/Interfaces/WorkspaceFilesController";

import type { ChatWorkspace } from "./ChatWorkspace";

export interface AgentRuntimesInput
{
  readonly bridge: NativeBridge;
  readonly piRuntime: PiAppRuntime;
  readonly projects: ProjectLibrary;
  readonly mcpServices: McpServices;
  readonly scopedChatStoreRef: RefObject<ScopedChatStore>;
  readonly workspaceFilesRef: RefObject<WorkspaceFilesController>;
  readonly workspaceRef: RefObject<ChatWorkspace>;
  readonly web: WebAccess;
  /** The speech settings that hold it come after the runner, so it is read through a ref (as are the refs below). */
  readonly persona: RefObject<(chatId: string) => Promise<AgentPersona>>;
  /** Null: none. It hears audio and video files too. */
  readonly recognizer: RefObject<() => AgentRecognizer | null>;
  /** The user's setting. */
  readonly pictures: RefObject<() => number>;
  /** Its last word heard or caption shown; now while it talks. */
  readonly quietSince: RefObject<() => number>;
  readonly acpOn: RefObject<() => boolean>;
  /** Its registry id; empty: the default. */
  readonly acpAgent: RefObject<() => string>;
  /** The speech settings as they are now: the built-in skills switched off and what `read_settings` tells. */
  readonly speech: RefObject<() => SpeechPreference>;
  readonly agentLibrary: AgentLibraryRepository;
}
