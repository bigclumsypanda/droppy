import { useEffect, useState, useSyncExternalStore } from "react";

import { MODEL_LOAD } from "@/Views/Models/Voice/Config/ModelLoadConfig";
import type { ShownModelLoad } from "@/Views/Models/Voice/Interfaces/ShownModelLoad";
import { SpeechModelLoads } from "@/Views/Models/Voice/SpeechModelLoads";

/** Milliseconds. */
const TICK_MS = 120;

/**
 * Only once a load has taken long enough to be worth a word; null otherwise. Re-renders while it loads, so a bar timed
 * by the last load moves.
 */
export function useSpeechModelLoad(loads: SpeechModelLoads, kind?: "voice" | "recognizer"): { readonly shown: ShownModelLoad; readonly share: number | null } | null
{
  const state = useSyncExternalStore((listener) => loads.subscribe(listener), () => loads.current);
  const shown = kind === undefined ? (state.voice ?? state.recognizer) : state[kind];
  const [now, setNow] = useState(() => performance.now());
  const loading = shown?.load.state === "loading";

  useEffect(() => {
    if (!loading) {
      return;
    }

    const timer = window.setInterval(() => setNow(performance.now()), TICK_MS);

    return () => window.clearInterval(timer);
  }, [loading]);

  if (shown === null || (loading && now - shown.startedAt < MODEL_LOAD.showAfterMs)) {
    return null;
  }

  return { shown, share: SpeechModelLoads.share(shown, now) };
}
