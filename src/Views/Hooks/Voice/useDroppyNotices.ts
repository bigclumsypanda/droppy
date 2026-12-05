import { useEffect, useMemo } from "react";

import type { OverlayPort } from "@/Application/Ports/Interfaces/OverlayPort";
import type { ChatNavigator } from "@/Views/Models/Chat/Navigation/ChatNavigator";
import { DroppyNotices } from "@/Views/Models/Voice/DroppyNotices";
import type { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";
import type { VoiceConversation } from "@/Views/Models/Voice/VoiceConversation";

/**
 * Pokes, drags and resizes of the floating Droppy, told to the chat on screen; returned so the chat's own companion tells
 * its pokes through the same notices (one pause after an answer for both). Only events: nothing is polled. Its pokes may
 * begin a chat (it sits there); the rest wait for one.
 */
export function useDroppyNotices(overlay: OverlayPort, settings: SpeechSettingsStore, navigator: ChatNavigator, voice: VoiceConversation): DroppyNotices
{
  const notices = useMemo(() =>
    new DroppyNotices(settings, navigator, {
      answering: () => {
        const phase = voice.snapshot().phase;

        return phase === "thinking" || phase === "speaking" || voice.hushed;
      },
      watch: (listener) => voice.subscribe(listener),
      hush: (on) => voice.hush(on),
    }), [navigator, settings, voice]);

  useEffect(() => {
    const sized = (): void => {
      if (settings.loaded) {
        notices.sized(settings.current.droppySize);
      }
    };

    sized();
    const unsubscribe = settings.subscribe(sized);
    const dragged = overlay.onDroppyDrag((drag) => notices.dragged(drag));
    const poked = overlay.onDroppyRequest((request) => request === "poke" && notices.poked(true));

    return () => {
      unsubscribe();
      notices.dispose();
      void dragged.then((unlisten) => unlisten());
      void poked.then((unlisten) => unlisten());
    };
  }, [notices, overlay, settings]);

  return notices;
}
