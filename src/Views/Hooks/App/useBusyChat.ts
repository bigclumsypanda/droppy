import { useEffect, useState } from "react";

import type { AgentEventTap } from "@/Application/Agents/Models/AgentEventTap";

export function useBusyChat(turns: AgentEventTap): string | null
{
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() =>
    turns.subscribe((signal) => {
      if (signal.kind === "started") {
        setBusy(signal.chatId);
      } else if (signal.kind === "ended") {
        setBusy((current) => (current === signal.chatId ? null : current));
      }
    }), [turns]);

  return busy;
}
