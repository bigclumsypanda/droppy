import type { RemoteMcpManager } from "@/Application/Mcp/Interfaces/RemoteMcpManager";
import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";

export interface WhiteboardActionsOptions
{
  readonly port: Pick<WorkspacePort, "runCommand" | "cancelCommand">;
  readonly openLink: (url: string) => Promise<void>;
  readonly mcp: Pick<RemoteMcpManager, "snapshot" | "subscribe" | "reconnect">;
  readonly refresh: () => void;
  readonly place: () => Promise<{ readonly folder: string; readonly home: string }>;
}
