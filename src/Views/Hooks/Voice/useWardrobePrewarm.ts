import { useEffect } from "react";

import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";
import { useCompanionThumbnails } from "@/Views/Hooks/Voice/useCompanionThumbnails";
import { CompanionPaletteReader } from "@/Views/Models/Voice/CompanionPaletteReader";
import { CompanionTileLooks } from "@/Views/Models/Voice/CompanionTileLooks";

/** Milliseconds after start, at the latest. */
const PREWARM_AFTER_MS = 4000;

/**
 * Read back from disk where an earlier run kept them, else drawn with their shader programs built in the background,
 * so the first visit to Droppy's page builds no program.
 */
export function useWardrobePrewarm(look: () => CompanionLook): void
{
  const thumbnails = useCompanionThumbnails();

  useEffect(() => {
    const start = (): void => thumbnails.prewarm(CompanionTileLooks.wardrobe(look()), CompanionPaletteReader.read(document.documentElement));

    if (typeof window.requestIdleCallback === "function") {
      const idle = window.requestIdleCallback(start, { timeout: PREWARM_AFTER_MS });

      return () => window.cancelIdleCallback(idle);
    }

    const timer = window.setTimeout(start, PREWARM_AFTER_MS);

    return () => window.clearTimeout(timer);
    // Once per app start: the look of that moment; the page itself makes ahead for the look it shows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thumbnails]);
}
