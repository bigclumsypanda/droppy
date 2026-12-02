import type { ChatScope } from "@/Application/Chat/Interfaces/ChatScope";
import type { ScopedChatStore } from "@/Application/Chat/Persistence/ScopedChatStore";
import type { WorkspaceFileSink } from "@/Application/Projects/Files/Interfaces/WorkspaceFileSink";
import type { ChatTurnRunner } from "@/Views/Models/Chat/Interfaces/ChatTurnRunner";
import type { DocumentChatAttachmentAdapter } from "../Runtime/DocumentChatAttachmentAdapter";

export interface ScopedChatRuntimeOptions
{
  readonly store: ScopedChatStore;
  readonly scope: ChatScope;
  readonly defaultTitlePrefix: string;
  readonly runner: ChatTurnRunner;
  /** Absent keeps sent attachments beside the transcript. */
  readonly projectFiles?: () => WorkspaceFileSink | null;
  /** Shared by the page (pictures sent from outside the chat); else one of its own over `projectFiles`. */
  readonly attachments?: DocumentChatAttachmentAdapter;
}
