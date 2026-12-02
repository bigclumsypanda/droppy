import type { ChatRepository } from "@/Application/Persistence/Interfaces/ChatRepository";
import type { ChatToolEventInput } from "@/Application/Persistence/Interfaces/ChatToolEventInput";
import type { CopyProjectChatsInput } from "../Interfaces/CopyProjectChatsInput";
import type { ScopedChatSession } from "../Interfaces/ScopedChatSession";
import type { ChatAttachmentSourceStore } from "./ChatAttachmentSourceStore";
import { ScopedChatSessionCodec } from "./ScopedChatSessionCodec";

/**
 * Threads are decoded and re-encoded under the branch project with new ids, so model selection and reasoning survive
 * instead of depending on the raw envelope in the `title` column. The assistant envelope's chat anchor is repointed;
 * the copies are independent afterwards.
 */
export class ScopedChatBranchCopier
{
  static async copy(chat: ChatRepository, input: CopyProjectChatsInput, sources: ChatAttachmentSourceStore): Promise<number>
  {
    if (input.fromProjectId === input.toProjectId) {
      return 0;
    }

    let copied = 0;

    const sessions = await chat.listScopedSessions(input.fromProjectId);

    for (const record of sessions) {
      const session = ScopedChatSessionCodec.decode(record);

      if (session === null) {
        continue;
      }

      const chatId = crypto.randomUUID();

      const branchSession: ScopedChatSession = {
        ...session,
        id: chatId,
        scope: { projectId: input.toProjectId },
        archivedScope: null,
      };

      await chat.createSession({
        id: chatId,
        title: ScopedChatSessionCodec.encodeMetadata(branchSession),
        createdAt: branchSession.createdAt,
        updatedAt: branchSession.updatedAt,
        projectId: input.toProjectId,
        companionPresetId: record.companionPresetId,
      });

      await ScopedChatBranchCopier.copyMessages(chat, session.id, chatId);
      await sources.copy(session.id, chatId);
      await chat.copyCompanion(session.id, chatId);
      copied += 1;
    }

    return copied;
  }

  private static async copyMessages(chat: ChatRepository, fromChatId: string, toChatId: string): Promise<void>
  {
    const messages = await chat.listMessages(fromChatId);

    for (const message of messages) {
      const messageId = crypto.randomUUID();
      const events = await chat.listToolEvents(message.id);

      const inputs: ChatToolEventInput[] = events.map((event) => ({
        id: crypto.randomUUID(),
        toolName: event.toolName,
        args: event.args,
        result: event.result,
        createdAt: event.createdAt,
      }));

      await chat.commitMessage(toChatId, {
        id: messageId,
        role: message.role,
        content: message.role === "assistant" ? ScopedChatBranchCopier.repointEnvelope(message.content, toChatId) : message.content,
        createdAt: message.createdAt,
        toolEvents: inputs,
      }, message.createdAt);
    }
  }

  private static repointEnvelope(content: string, chatId: string): string
  {
    try {
      const envelope = JSON.parse(content) as { chatId?: unknown };

      if (typeof envelope.chatId !== "string") {
        return content;
      }

      return JSON.stringify({ ...envelope, chatId });
    } catch {
      return content;
    }
  }
}
