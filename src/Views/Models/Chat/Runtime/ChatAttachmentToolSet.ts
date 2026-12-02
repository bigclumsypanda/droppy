import type { ChatAttachmentEntry } from "@/Application/Agents/Interfaces/ChatAttachmentEntry";
import type { DroppyBoundTool } from "@/Application/Agents/Interfaces/DroppyBoundTool";
import { ChatAttachmentToolFactory } from "@/Application/Agents/Tools/ChatAttachmentToolFactory";
import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";
import type { ChatMessage } from "@/Application/Chat/Types/ChatMessage";
import { BrowserPictureMagnifier } from "@/Views/Lib/Raster/BrowserPictureMagnifier";

import type { ChatAttachmentToolSetInput } from "../Interfaces/ChatAttachmentToolSetInput";

/**
 * In a project a sent attachment becomes a project file, read with the project file tools; these tools exist only for a
 * chat with attachments from before project files, or whose attachments stay with it.
 */
export class ChatAttachmentToolSet
{
  static create(input: ChatAttachmentToolSetInput): readonly DroppyBoundTool[]
  {
    const { dependencies, request } = input;
    const loadSource = dependencies.loadChatAttachmentSource;

    if (loadSource === undefined) {
      return [];
    }

    const entries = ChatAttachmentToolSet.entries(request.history, request.attachments ?? []);

    if (entries.length === 0) {
      return [];
    }

    return ChatAttachmentToolFactory.create({
      attachments: () => entries,
      loadSource: (attachmentId) => loadSource(request.chatId, attachmentId),
      magnifier: new BrowserPictureMagnifier(),
    });
  }

  /** Project files are read with the project file tools instead. */
  private static entries(history: readonly ChatMessage[], current: readonly ChatAttachmentRef[]): readonly ChatAttachmentEntry[]
  {
    const earlier = history.flatMap((message) => message.role === "user" ? message.attachments.map((ref) => ({ ref, current: false })) : []);
    const all = [...earlier, ...current.map((ref) => ({ ref, current: true }))];

    return all.filter((entry) => entry.ref.fileId == null);
  }
}
