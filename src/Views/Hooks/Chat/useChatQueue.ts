import { type CompleteAttachment, type PendingAttachment, useAui, useAuiState } from "@assistant-ui/react";
import { type KeyboardEvent, useContext, useSyncExternalStore } from "react";

import { ChatQueueContext } from "@/Views/Models/Chat/Queue/ChatQueueContext";
import type { QueuedMessage } from "@/Views/Models/Chat/Queue/Interfaces/QueuedMessage";

/**
 * While Droppy works, Enter (or the queue button) queues what is written with its attachments; the turn takes it right
 * after the calls it is making.
 */
export function useChatQueue(): {
  readonly available: boolean;
  readonly items: readonly QueuedMessage[];
  readonly enqueue: () => void;
  readonly key: (event: KeyboardEvent) => void;
  readonly remove: (id: string) => void;
  readonly edit: (id: string) => void;
  readonly sendNow: (id: string) => void;
}
{
  const aui = useAui();
  const parts = useContext(ChatQueueContext);
  const chatId = useAuiState((state) => state.threadListItem.remoteId) ?? null;
  const running = useAuiState((state) => state.thread.isRunning);
  useSyncExternalStore((listener) => parts?.queue.subscribe(listener) ?? (() => undefined), () => parts?.queue.revision ?? 0);
  const items = parts === null ? [] : parts.queue.shown(chatId);

  const enqueue = (): void => {
    const composer = aui.composer.getState();
    const text = composer.text.trim();

    if (parts === null || chatId === null || (text.length === 0 && composer.attachments.length === 0)) {
      return;
    }

    const attachments = composer.attachments;

    void Promise.all(attachments.map((attachment) => attachment.status.type === "complete" ? Promise.resolve(attachment as CompleteAttachment) : parts.prepare(attachment as PendingAttachment)))
      .then(async (ready) => {
        await aui.composer.reset();
        await parts.conductor.signal({ kind: "message", from: "composer" }, { text, attachments: ready });
      })
      .catch((error: unknown) => console.warn("[droppy] the message could not be queued", error));
  };

  const key = (event: KeyboardEvent): void => {
    // Only the editor's Enter: a focused button (Stop, Send now, Remove) keeps its own.
    const inEditor = event.target instanceof HTMLElement && event.target.isContentEditable;

    if (!running || parts === null || !inEditor || event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) {
      return;
    }

    const text = aui.composer.getState().text;

    // A mention or a command being picked takes Enter for itself.
    if (/(?:^|\s)[@/][^\s]*$/u.test(text)) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    enqueue();
  };

  return {
    available: parts !== null && running,
    items,
    enqueue,
    key,
    remove: (id) => {
      if (parts !== null && chatId !== null) {
        parts.queue.remove(chatId, id);
      }
    },
    edit: (id) => {
      const taken = parts === null || chatId === null ? null : parts.queue.remove(chatId, id);

      if (taken === null) {
        return;
      }

      const current = aui.composer.getState().text.trim();

      aui.composer.setText(current.length === 0 ? taken.text : `${taken.text}\n${current}`);

      for (const attachment of taken.attachments) {
        if (attachment.file !== undefined) {
          void aui.composer.addAttachment(attachment.file);
        }
      }
    },
    sendNow: (id) => {
      if (parts === null || chatId === null) {
        return;
      }

      parts.queue.hurry(chatId, id);
      void parts.conductor.signal({ kind: "send-now" });
    },
  };
}
