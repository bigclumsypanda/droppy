import { useCallback, useMemo, useState } from "react";

import { SIDE_PANELS_STORAGE_KEY } from "@/Views/Models/App/Config/SidePanelsConfig";
import type { SidePanels } from "@/Views/Models/App/Interfaces/SidePanels";

interface Kept
{
  readonly chatList: boolean;
  readonly inspector: boolean;
}

function read(): Kept
{
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(SIDE_PANELS_STORAGE_KEY) ?? "{}");
    const record = typeof stored === "object" && stored !== null ? stored as Record<string, unknown> : {};

    return { chatList: record["chatList"] !== false, inspector: record["inspector"] !== false };
  } catch {
    return { chatList: true, inspector: true };
  }
}

function keep(kept: Kept): void
{
  try {
    window.localStorage.setItem(SIDE_PANELS_STORAGE_KEY, JSON.stringify(kept));
  } catch {
    // A window without storage opens both again next time.
  }
}

/**
 * Both start open. A window too narrow for the chat and the inspector side by side keeps the chat whole; its button
 * then opens the inspector over the chat for a moment, which the next roomy window forgets.
 */
export function useSidePanels(): SidePanels
{
  const [kept, setKept] = useState(read);
  const [roomy, setRoomyState] = useState(true);
  const [over, setOver] = useState(false);

  const change = useCallback((patch: Partial<Kept>) => {
    setKept((previous) => {
      const next = { ...previous, ...patch };

      keep(next);

      return next;
    });
  }, []);

  const setRoomy = useCallback((next: boolean) => {
    setRoomyState(next);

    if (next) {
      setOver(false);
    }
  }, []);

  return useMemo(() => ({
    chatList: { open: kept.chatList, toggle: () => change({ chatList: !kept.chatList }) },
    inspector: {
      open: roomy ? kept.inspector : over,
      wanted: kept.inspector,
      over: !roomy && over,
      toggle: () => (roomy ? change({ inspector: !kept.inspector }) : setOver(!over)),
      setRoomy,
    },
  }), [change, kept, over, roomy, setRoomy]);
}
