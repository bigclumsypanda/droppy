import { useEffect, useRef, useSyncExternalStore } from "react";

import type { DocumentAgentRuntimeKind } from "@/Application/Agents/Types/DocumentAgentRuntimeKind";

import type { RuntimeModeInput } from "./Interfaces/RuntimeModeInput";

/**
 * Each mode keeps its own projects and chats; switching goes back to the chat left there in this run, else to that
 * mode's latest project on a new chat. Null until the stored settings are read, so the window opens straight on the
 * right mode with no swap.
 */
export function useRuntimeMode(input: RuntimeModeInput): DocumentAgentRuntimeKind | null
{
  const { settings, library, projects, homeName, activeChatId, showChat, report } = input;
  const wanted = useSyncExternalStore((listener) => settings.subscribe(listener), () => useRuntimeMode.wanted(settings));
  const active = library.active === null ? undefined : library.projects.find((candidate) => candidate.id === library.active?.id);
  const shown = active?.runtime ?? null;
  const left = useRef(new Map<DocumentAgentRuntimeKind, { readonly projectId: string; readonly chatId: string | null }>());
  const moving = useRef<DocumentAgentRuntimeKind | null>(null);

  useEffect(() => {
    // Not while moving: the chat opened on the way belongs to the mode being entered.
    if (shown !== null && library.active !== null && moving.current === null) {
      left.current.set(shown, { projectId: library.active.id, chatId: activeChatId });
    }
  }, [activeChatId, library.active, shown]);

  useEffect(() => {
    if (shown !== null && shown === moving.current) {
      moving.current = null;
    }

    if (wanted === null || shown === null || wanted === shown || moving.current === wanted) {
      return;
    }

    moving.current = wanted;
    const back = left.current.get(wanted);
    const there = back !== undefined && library.projects.some((candidate) => candidate.id === back.projectId) ? back : null;

    const going = there !== null ? Promise.resolve(showChat(there.projectId, there.chatId)) : projects.openLatest(homeName, wanted).then((project) => showChat(project.id, null));

    void going.catch((error: unknown) => {
      moving.current = null;
      report(error);
    });
  }, [homeName, library.projects, showChat, projects, report, shown, wanted]);

  return wanted;
}

/** Null until the stored settings are read. */
useRuntimeMode.wanted = (settings: RuntimeModeInput["settings"]): DocumentAgentRuntimeKind | null => {
  if (!settings.loaded) {
    return null;
  }

  return settings.current.acpOn ? "acp" : "pi";
};
