import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";

import type { AgentBackground } from "../Models/AgentBackground";
import type { WorkspaceToolDependencies } from "../Tools/Workspace/WorkspaceToolDependencies";
import type { AgentProjectResources } from "./AgentProjectResources";
import type { AgentRunScope } from "./AgentRunScope";
import type { ProjectFileToolDependencies } from "./ProjectFileToolDependencies";
import type { ProjectRunContext } from "./ProjectRunContext";

export interface ScopedToolSetDependencies
{
  readonly context: ProjectRunContext;
  readonly scope: AgentRunScope;
  readonly resources: AgentProjectResources | null;
  /** Absent: no file tools. */
  readonly projectFiles?: ProjectFileToolDependencies;
  /** Absent: no workspace tools (tests, the browser preview). */
  readonly workspace?: { readonly tools: WorkspaceToolDependencies; readonly windows: boolean; readonly desktop?: DesktopPort; readonly background?: AgentBackground };
  /** Built-in skills the user switched off, read at each call. Absent: none. */
  readonly skillsOff?: () => readonly string[];
}
