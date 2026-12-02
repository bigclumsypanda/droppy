import type { ChatToolFile } from "@/Application/Chat/Interfaces/ChatToolFile";

export interface ExternalToolEnd
{
  readonly toolName: string;
  readonly toolCallId: string;
  readonly isError: boolean;
  readonly output?: string;
  readonly summary?: string;
  /** Shown as a read, not a change. */
  readonly readOnly?: boolean;
  readonly files?: readonly ChatToolFile[];
}
