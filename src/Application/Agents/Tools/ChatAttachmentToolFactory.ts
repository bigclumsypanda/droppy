import type { ChatAttachmentToolDependencies } from "../Interfaces/ChatAttachmentToolDependencies";
import type { DroppyBoundTool } from "../Interfaces/DroppyBoundTool";
import { MagnifierArguments } from "../Models/MagnifierArguments";
import type { DroppyToolHandler } from "../Types/DroppyToolHandler";
import { ChatAttachmentReadHandlers } from "./ChatAttachmentReadHandlers";
import { ChatAttachmentToolDefinitions } from "./ChatAttachmentToolDefinitions";

/** Added by the chat runner on top of the `AgentToolSetFactory` set: attachments belong to a chat, not the project. */
export class ChatAttachmentToolFactory
{
  static create(dependencies: ChatAttachmentToolDependencies): readonly DroppyBoundTool[]
  {
    const handlers: Readonly<Record<string, DroppyToolHandler>> = {
      list_chat_attachments: () => Promise.resolve(ChatAttachmentReadHandlers.list(dependencies)),
      view_chat_attachment: (input) => ChatAttachmentReadHandlers.view(dependencies, String(input["attachmentId"]), MagnifierArguments.request(input)),
    };

    return ChatAttachmentToolDefinitions.create().map((definition) => ({
      ...definition,
      handle: handlers[definition.name] ?? (() => Promise.resolve({ ok: false as const, error: `no handler for '${definition.name}'` })),
    }));
  }
}
