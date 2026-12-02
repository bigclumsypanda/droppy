import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";
import type { WebAccess } from "@/Application/Workspace/Interfaces/WebAccess";

import type { AgentRecognizer } from "../../Interfaces/AgentRecognizer";

export interface WorkspaceToolDependencies
{
  readonly port: WorkspacePort;
  readonly web: WebAccess;
  /** Absolute. */
  readonly place: () => Promise<{ readonly folder: string; readonly home: string }>;
  /** `path` is absolute: the folder's settings it holds (`.mcp.json`, a skill) are read again. */
  readonly wrote?: (path: string) => void;
  /** Windows and macOS. Null hearing: none chosen, nothing is heard; absent: no `read_media`. */
  readonly media?: { readonly hearing: () => AgentRecognizer | null };
}
