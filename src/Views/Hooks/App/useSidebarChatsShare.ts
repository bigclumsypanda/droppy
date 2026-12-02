import { useCallback, useContext, useEffect, useRef, useState } from "react";

import { SIDEBAR_CHATS_SHARE } from "@/Application/Preferences/Config/SidebarLayoutConfig";
import type { WorkspaceLayoutPreference } from "@/Application/Preferences/Interfaces/WorkspaceLayoutPreference";
import { PreferencesContext } from "@/Views/Providers/Preferences/preferences-context";

/** Percent of the sidebar's height; changes at once while dragged (`preview`) and is kept when let go (`commit`). */
export function useSidebarChatsShare(): {
  readonly share: number;
  readonly preview: (share: number) => void;
  readonly commit: (share: number) => void;
}
{
  const preferences = useContext(PreferencesContext);
  const [share, setShare] = useState<number>(SIDEBAR_CHATS_SHARE.fallback);
  const layout = useRef<WorkspaceLayoutPreference>({});
  const touched = useRef(false);

  useEffect(() => {
    if (preferences === null) {
      return;
    }

    void preferences.getWorkspaceLayout().then((stored) => {
      layout.current = { ...stored, ...layout.current };

      // A drag made while the stored value loaded wins.
      if (!touched.current && stored.sidebarChatsShare !== undefined) {
        setShare(bounded(stored.sidebarChatsShare));
      }
    });
  }, [preferences]);

  const preview = useCallback((next: number): void => {
    touched.current = true;
    setShare(bounded(next));
  }, []);

  const commit = useCallback((next: number): void => {
    const kept = bounded(next);

    touched.current = true;
    setShare(kept);
    layout.current = { ...layout.current, sidebarChatsShare: kept };

    void preferences?.setWorkspaceLayout(layout.current).catch((error: unknown) => {
      console.warn("[droppy] failed to keep the sidebar's chats height", error);
    });
  }, [preferences]);

  return { share, preview, commit };
}

function bounded(share: number): number
{
  return Math.round(Math.min(SIDEBAR_CHATS_SHARE.max, Math.max(SIDEBAR_CHATS_SHARE.min, share)) * 10) / 10;
}
