import type { CompleteAttachment } from "@assistant-ui/react";
import { useEffect } from "react";

import type { DocumentChatAttachmentAdapter } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatAttachmentAdapter";
import type { ChatNavigator } from "@/Views/Models/Chat/Navigation/ChatNavigator";
import type { TurnConductor } from "@/Views/Models/Chat/Queue/TurnConductor";

/**
 * While Droppy works an ask waits in the chat's queue and reaches the agent right after its calls (work on the mouse
 * and keys gives way, since the launcher took them). One asked for a new chat stops the work. The composer's draft is
 * left as it is.
 */
export function useOutsideAsks(navigator: ChatNavigator, attachments: DocumentChatAttachmentAdapter, conductor: TurnConductor, begun: () => boolean): void
{
  useEffect(() => {
    const attach = async (picture: File | null): Promise<CompleteAttachment[]> => {
      if (picture === null) {
        return [];
      }

      try {
        const pending = await attachments.add({ file: picture });

        return pending.status.type === "incomplete" ? [] : [await attachments.send(pending)];
      } catch (error) {
        // The words still go; the picture's refusal was told where it happened.
        console.warn("[droppy] the picture could not go with the request", error);

        return [];
      }
    };

    // Each ask's picture is made ready before the next ask goes, so none overtakes another.
    let order = Promise.resolve();

    const take = (): void => {
      for (const ask of navigator.takeAsks()) {
        order = order.then(async () => {
          if (ask.notice === true) {
            if (ask.opens !== true && !begun()) {
              return;
            }

            await conductor.signal({ kind: "message", from: "news" }, { text: ask.text, attachments: [], notice: true });

            return;
          }

          const message = { text: ask.text, attachments: await attach(ask.picture) };

          await conductor.signal(ask.newChat ? { kind: "new-chat" } : { kind: "message", from: "launcher" }, message);
        }).catch((error: unknown) => console.warn("[droppy] cannot send the request into the chat", error));
      }
    };

    take();

    return navigator.subscribe(take);
  }, [attachments, begun, conductor, navigator]);
}
