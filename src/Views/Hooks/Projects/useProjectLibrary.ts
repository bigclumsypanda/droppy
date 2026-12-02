import { useEffect, useState } from "react";

import type { ProjectLibrary } from "@/Application/Projects/Library/Interfaces/ProjectLibrary";

import type { ProjectLibraryView } from "./Interfaces/ProjectLibraryView";

/**
 * On mount it opens the most recently used project, creating the first one when there is none, so the window always
 * starts in a conversation.
 */
export function useProjectLibrary(library: ProjectLibrary, defaultName: string): ProjectLibraryView
{
  const [view, setView] = useState<ProjectLibraryView>({ projects: [], active: library.active.current(), revision: library.active.revision });

  useEffect(() => {
    let disposed = false;

    const refresh = (): void => {
      void library.list().then((projects) => {
        if (!disposed) {
          setView((current) => ({ ...current, projects }));
        }
      });
    };

    const unsubscribeList = library.subscribe(refresh);

    const unsubscribeActive = library.active.subscribe(() => {
      setView((current) => ({ ...current, active: library.active.current(), revision: library.active.revision }));
      refresh();
    });

    void library.openLatest(defaultName).catch((error: unknown) => console.error("[droppy] cannot open a project", error)).finally(refresh);

    return () => {
      disposed = true;
      unsubscribeList();
      unsubscribeActive();
    };
  }, [defaultName, library]);

  return view;
}
