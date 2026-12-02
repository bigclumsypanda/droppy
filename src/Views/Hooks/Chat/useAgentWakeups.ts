import { useEffect, useState } from "react";

import type { AgentBackground } from "@/Application/Agents/Models/AgentBackground";
import type { TurnConductor } from "@/Views/Models/Chat/Queue/TurnConductor";

/**
 * News goes through the conductor as news, not the user's words, and is never shown as a request. News for another
 * chat waits until that chat is opened.
 */
export function useAgentWakeups(background: AgentBackground | undefined, chatId: string | null, conductor: TurnConductor): void
{
  const [news, setNews] = useState(0);

  useEffect(() => {
    if (background === undefined) {
      return;
    }

    const unsubscribe = background.subscribe(() => setNews((count) => count + 1));

    return () => {
      unsubscribe();
    };
  }, [background]);

  useEffect(() => {
    if (background === undefined || chatId === null || background.pending(chatId) === 0) {
      return;
    }

    const message = background.take(chatId);

    if (message !== null) {
      void conductor.signal({ kind: "message", from: "news" }, { text: message, attachments: [], notice: true });
    }
  }, [background, chatId, conductor, news]);
}
