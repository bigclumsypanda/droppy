import { useLayoutEffect, useRef, useState } from "react";

/** `.droppy-row-close`. */
const CLOSE_MS = 180;

/**
 * A new chat left while still empty folds its row away instead of vanishing; one whose first message was sent leaves
 * nothing (its own row takes the place).
 */
export function useClosingDraft(draftIn: string | null, activeChatId: string | null): string | null
{
  const [closing, setClosing] = useState<string | null>(null);
  const previous = useRef({ draftIn, activeChatId });

  // Before paint, so the row never disappears for a frame first.
  useLayoutEffect(() => {
    const was = previous.current;
    previous.current = { draftIn, activeChatId };

    const became = draftIn === null && was.activeChatId === activeChatId;

    if (was.draftIn === null || draftIn === was.draftIn || became) {
      return;
    }

    setClosing(was.draftIn);
    const timer = window.setTimeout(() => setClosing(null), CLOSE_MS);

    return () => window.clearTimeout(timer);
  }, [activeChatId, draftIn]);

  return closing === draftIn ? null : closing;
}
