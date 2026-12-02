import { useAui, useAuiState } from "@assistant-ui/react";
import { useEffect, useRef, useSyncExternalStore } from "react";

import { NOTICE_METADATA } from "@/Views/Models/Chat/AssistantUi/Config/DocumentChatMetadataConfig";
import type { ChatQueue } from "@/Views/Models/Chat/Queue/ChatQueue";

/**
 * A turn under way takes what waits itself, so this sends what came as it ended, or while Droppy was still saying its
 * answer (`quiet`: a new turn would cut its speech short), or what a stop held back.
 */
export function useQueueDrain(queue: ChatQueue, chatId: string | null, quiet: boolean): void
{
  const aui = useAui();
  const running = useAuiState((state) => state.thread.isRunning);

  const finished = useAuiState((state) => {
    const last = state.thread.messages.at(-1);

    return last?.role !== "assistant" || last.status?.type === "complete";
  });

  const revision = useSyncExternalStore((listener) => queue.subscribe(listener), () => queue.revision);
  const wasRunning = useRef(running);

  useEffect(() => {
    if (chatId === null) {
      return;
    }

    if (running) {
      wasRunning.current = true;
      queue.began(chatId);

      return;
    }

    // A turn the user stopped holds back what was waiting then.
    if (wasRunning.current) {
      wasRunning.current = false;

      if (!finished) {
        queue.stopped(chatId);
      }
    }

    if (!quiet) {
      return;
    }

    const next = queue.next(chatId);

    if (next !== null) {
      aui.thread.append({
        role: "user",
        content: next.text.length === 0 ? [] : [{ type: "text", text: next.text }],
        attachments: [...next.attachments],
        ...(next.notice === true ? { metadata: NOTICE_METADATA } : {}),
      });
    }
  }, [aui, chatId, finished, queue, quiet, revision, running]);
}
