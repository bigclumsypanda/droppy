import { useAui, useAuiState } from "@assistant-ui/react";
import { useEffect, useMemo, useRef } from "react";

import { NOTICE_METADATA } from "@/Views/Models/Chat/AssistantUi/Config/DocumentChatMetadataConfig";
import type { ChatTurnRunner } from "@/Views/Models/Chat/Interfaces/ChatTurnRunner";
import type { ChatQueue } from "@/Views/Models/Chat/Queue/ChatQueue";
import { ChatTurnInboxes } from "@/Views/Models/Chat/Queue/ChatTurnInboxes";
import { TurnConductor } from "@/Views/Models/Chat/Queue/TurnConductor";
import type { VoiceConversation } from "@/Views/Models/Voice/VoiceConversation";

/** A stopped turn and a new chat are looked for this often, and waited for this long at most. */
const SETTLE_TICK_MS = 60;
const SETTLE_MOST_MS = 3_000;

export function useTurnConductor(parts: {
  readonly runner: ChatTurnRunner;
  readonly queue: ChatQueue;
  readonly voice: VoiceConversation;
  readonly keep: (chatId: string, attachmentIds: readonly string[]) => void;
}): TurnConductor
{
  const { runner, queue, voice, keep } = parts;
  const aui = useAui();
  const chatId = useAuiState((state) => state.threadListItem.remoteId) ?? null;
  const chatRef = useRef(chatId);
  chatRef.current = chatId;

  useEffect(() => {
    runner.listenTo?.(new ChatTurnInboxes(queue, keep));

    return () => runner.listenTo?.(null);
  }, [keep, queue, runner]);

  return useMemo(() => {
    const until = async (done: () => boolean): Promise<void> => {
      for (let waited = 0; waited < SETTLE_MOST_MS && !done(); waited += SETTLE_TICK_MS) {
        await new Promise((resolve) => window.setTimeout(resolve, SETTLE_TICK_MS));
      }
    };

    return new TurnConductor({
      state: () => ({ running: aui.thread.getState().isRunning, controlling: runner.controlling?.() === true, speaking: voice.snapshot().phase === "speaking" }),
      chatId: () => chatRef.current,
      queue,
      send: (message) => {
        aui.thread.append({
          role: "user",
          content: message.text.length === 0 ? [] : [{ type: "text", text: message.text }],
          attachments: [...message.attachments],
          // News is marked so the whiteboard and the earlier requests leave it out.
          ...(message.notice === true ? { metadata: NOTICE_METADATA } : {}),
        });

        return Promise.resolve();
      },
      yieldTools: (scope) => runner.yieldTools?.(scope),
      stopTurn: async () => {
        voice.interrupt();

        if (runner.abort !== undefined) {
          runner.abort();
          await until(() => !aui.thread.getState().isRunning);
        }

        if (aui.thread.getState().isRunning) {
          aui.thread.cancelRun();
          await until(() => !aui.thread.getState().isRunning);
        }
      },
      openNewChat: async () => {
        const before = aui.threads.getState().mainThreadId;

        aui.threads.switchToNewThread();
        await until(() => aui.threads.getState().mainThreadId !== before);
      },
      duck: () => voice.agent.duck(true),
    });
  }, [aui, queue, runner, voice]);
}
