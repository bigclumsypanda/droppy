import { useEffect, useState } from "react";

import type { ScopedChatSession } from "@/Application/Chat/Interfaces/ScopedChatSession";
import type { ScopedChatStore } from "@/Application/Chat/Persistence/ScopedChatStore";
import type { ProjectSummary } from "@/Application/Projects/Library/Interfaces/ProjectSummary";

export function useChatDirectory(store: ScopedChatStore, projects: readonly ProjectSummary[], revision: number): ReadonlyMap<string, readonly ScopedChatSession[]>
{
  const [directory, setDirectory] = useState<ReadonlyMap<string, readonly ScopedChatSession[]>>(new Map());

  useEffect(() => {
    let disposed = false;

    void Promise.all(projects.map(async (project) => [project.id, await store.listSessions({ projectId: project.id })] as const)).then((entries) => {
      if (!disposed) {
        setDirectory(new Map(entries));
      }
    }).catch((error: unknown) => console.warn("[droppy] cannot list chats", error));

    return () => {
      disposed = true;
    };
  }, [projects, revision, store]);

  return directory;
}
