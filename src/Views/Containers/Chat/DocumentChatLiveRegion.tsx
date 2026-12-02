import { useAuiState } from "@assistant-ui/react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

/**
 * The transcript is `aria-live="off"` so streaming never reads out every token; this region announces a turn
 * starting and finishing exactly once each.
 */
export function DocumentChatLiveRegion()
{
  const { t } = useTranslation("editor");
  const isRunning = useAuiState((state) => state.thread.isRunning);
  const [announcement, setAnnouncement] = useState<string | null>(null);
  const wasRunning = useRef(false);

  useEffect(() => {
    if (isRunning && !wasRunning.current) {
      setAnnouncement(t("chat.streaming"));
    }

    if (!isRunning && wasRunning.current) {
      setAnnouncement(t("chat.responded"));
    }

    wasRunning.current = isRunning;
  }, [isRunning, t]);

  return (
    <p aria-live="polite" className="sr-only" data-testid="chat-live-region" role="status">
      {announcement ?? ""}
    </p>
  );
}
