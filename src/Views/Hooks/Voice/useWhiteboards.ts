import { useAuiState } from "@assistant-ui/react";
import { useCallback, useMemo, useState } from "react";

import type { WhiteboardCues } from "@/Views/Models/Voice/Interfaces/WhiteboardCues";
import type { WhiteboardsState } from "@/Views/Models/Voice/Interfaces/WhiteboardsState";
import { Whiteboards } from "@/Views/Models/Voice/Whiteboards";

/**
 * A whiteboard the user goes back to holds only for the exchange it was picked in. Each thing appears once the words
 * before it have begun to sound (`cues`), so Droppy always speaks first and draws after.
 */
export function useWhiteboards(cues: WhiteboardCues): WhiteboardsState
{
  const messages = useAuiState((state) => state.thread.messages);
  const running = useAuiState((state) => state.thread.isRunning);
  const whole = useMemo(() => Whiteboards.of(messages, running), [messages, running]);
  const [held, setHeld] = useState<{ readonly id: string; readonly turn: number } | null>(null);
  const latest = whole.at(-1);
  const heldNow = latest?.live === true && !cues.open;

  // What a turn shows stays held after the thread stops, until the voice has caught up.
  if (heldNow && (held?.id !== latest.turn || held.turn !== cues.turn)) {
    setHeld({ id: latest.turn, turn: cues.turn });
  }

  const heldId = held !== null && held.turn === cues.turn ? held.id : null;
  const whiteboards = useMemo(() => Whiteboards.revealed(whole, cues, heldId), [cues, heldId, whole]);
  const [pick, setPick] = useState<{ readonly id: string; readonly turn: string } | null>(null);
  const turn = latest?.turn ?? "";
  const pinnedId = pick !== null && pick.turn === turn ? pick.id : null;
  const shown = useMemo(() => Whiteboards.shown(whiteboards, pinnedId), [pinnedId, whiteboards]);
  const show = useCallback((whiteboardId: string | null) => setPick(whiteboardId === null ? null : { id: whiteboardId, turn }), [turn]);

  return { whiteboards, shown, show };
}
