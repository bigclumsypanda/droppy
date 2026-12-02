import type { PromptCommand } from "@/Application/Agents/Interfaces/PromptCommand";
import type { WorkspaceMcpServer } from "@/Application/Workspace/Interfaces/WorkspaceMcpServer";
import type { WorkspaceSkill } from "@/Application/Workspace/Interfaces/WorkspaceSkill";

export interface ChatWorkspace
{
  /** Null until known. */
  readonly home: string | null;
  /** Every chat's, emptied by the app; null until known. */
  readonly scratch: string | null;
  /** Null until known. */
  readonly folder: string | null;
  /** `AGENTS.md` or `CLAUDE.md`, or null. */
  readonly instructions: { readonly file: string; readonly text: string } | null;
  readonly skills: readonly WorkspaceSkill[];
  readonly mcpServers: readonly WorkspaceMcpServer[];
  /** The folder's before the home folder's. */
  readonly commands: readonly PromptCommand[];
  readonly refresh: () => void;
  /** Waits for them on the first call. */
  readonly place: () => Promise<{ readonly folder: string; readonly home: string }>;
}
