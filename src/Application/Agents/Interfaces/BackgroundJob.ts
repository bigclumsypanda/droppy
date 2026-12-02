import type { WorkspaceJobEnd } from "@/Application/Ports/Interfaces/WorkspaceJobEnd";

export interface BackgroundJob
{
  readonly id: string;
  /** The message about its end goes there. */
  readonly chatId: string;
  readonly command: string;
  readonly cwd: string;
  readonly startedAt: number;
  read: number;
  ended: WorkspaceJobEnd | null;
}
