import { useAui, useAuiState } from "@assistant-ui/react";
import { useCallback, useContext } from "react";

import { TURN_RETRY_NOTE } from "@/Application/Agents/Config/TurnRetryConfig";
import { ChatQueueContext } from "@/Views/Models/Chat/Queue/ChatQueueContext";

/**
 * Sends the pictures and files of the message that turn answered: a failed turn kept no replay, so the model would see
 * only a note of them. Null outside a chat, where there is no conductor.
 */
export function useTurnRetry(): (() => void) | null
{
  const aui = useAui();
  const parts = useContext(ChatQueueContext);
  const chatId = useAuiState((state) => state.threadListItem.remoteId) ?? null;

  const retry = useCallback(() => {
    if (parts === null) {
      return;
    }

    const messages = aui.thread.getState().messages;
    const answered = messages.at(-2);
    const attachments = answered?.role === "user" ? answered.attachments ?? [] : [];

    const signal = parts.conductor.signal({ kind: "message", from: "news" }, { text: TURN_RETRY_NOTE, attachments: [...attachments], notice: true });

    // Waiting while Droppy finishes speaking, the retry goes first, as Send now would: what the failed turn held goes after.
    void signal.then(() => {
      const waiting = chatId === null ? undefined : [...parts.queue.list(chatId)].reverse().find((message) => message.notice === true && message.text === TURN_RETRY_NOTE);

      if (chatId !== null && waiting !== undefined) {
        parts.queue.hurry(chatId, waiting.id);
      }
    });
  }, [aui, chatId, parts]);

  return parts === null ? null : retry;
}
