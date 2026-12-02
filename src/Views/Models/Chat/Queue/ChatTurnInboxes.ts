import type { ThreadUserMessage } from "@assistant-ui/react";

import type { SteeredMessage } from "@/Application/Agents/Interfaces/SteeredMessage";
import type { TurnInbox } from "@/Application/Agents/Interfaces/TurnInbox";
import type { TurnInboxes } from "@/Application/Agents/Interfaces/TurnInboxes";
import { DocumentChatMetadataReader } from "../AssistantUi/Runtime/DocumentChatMetadataReader";
import { DocumentChatThreadInput } from "../AssistantUi/Runtime/DocumentChatThreadInput";
import { ChatAttachmentPromptNotes } from "../Runtime/ChatAttachmentPromptNotes";
import type { ChatQueue } from "./ChatQueue";
import type { QueuedMessage } from "./Interfaces/QueuedMessage";

/**
 * Attachments stay with the chat as a sent message keeps them (`keep`); what could not be delivered is given back as it
 * was.
 */
export class ChatTurnInboxes implements TurnInboxes
{
  private readonly queue: ChatQueue;
  /** By id, so one given back goes back whole. */
  private readonly taken = new Map<string, QueuedMessage>();
  private readonly keep: (chatId: string, attachmentIds: readonly string[]) => void;

  constructor(queue: ChatQueue, keep: (chatId: string, attachmentIds: readonly string[]) => void = () => undefined)
  {
    this.queue = queue;
    this.keep = keep;
  }

  of(chatId: string): TurnInbox
  {
    return {
      pending: () => this.queue.list(chatId).length > 0,
      take: () =>
        this.queue.takeAll(chatId).map((message) => {
          this.taken.set(message.id, message);

          const steered = ChatTurnInboxes.steered(message);

          if (steered.attachmentIds.length > 0) {
            this.keep(chatId, steered.attachmentIds);
          }

          return steered.message;
        }),
      restore: (messages) => {
        this.queue.restore(
          chatId,
          messages.flatMap((message) => {
            const queued = this.taken.get(message.id);

            return queued === undefined ? [] : [queued];
          }),
        );
      },
      subscribe: (listener) => this.queue.subscribe(listener),
    };
  }

  private static steered(message: QueuedMessage): { readonly message: SteeredMessage; readonly attachmentIds: readonly string[] }
  {
    const thread = {
      id: message.id,
      role: "user",
      content: message.text.length === 0 ? [] : [{ type: "text", text: message.text }],
      attachments: message.attachments,
      metadata: { custom: {} },
      createdAt: new Date(),
    } as unknown as ThreadUserMessage;

    const attachments = DocumentChatMetadataReader.userAttachments(thread);
    const prompt = ChatAttachmentPromptNotes.compose(DocumentChatThreadInput.userText(thread).trim(), attachments);

    return {
      message: { id: message.id, prompt, text: message.text, images: DocumentChatThreadInput.userImages(thread), notice: message.notice === true },
      attachmentIds: attachments.map((attachment) => attachment.id),
    };
  }
}
