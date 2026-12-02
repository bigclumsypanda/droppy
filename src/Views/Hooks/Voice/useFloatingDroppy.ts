import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { OverlayPort } from "@/Application/Ports/Interfaces/OverlayPort";
import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";
import { ActivityWording } from "@/Views/Models/Voice/ActivityWording";
import { BubbleActivity } from "@/Views/Models/Voice/BubbleActivity";
import type { CompanionStatusStore } from "@/Views/Models/Voice/CompanionStatusStore";
import type { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";
import type { VoiceConversation } from "@/Views/Models/Voice/VoiceConversation";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

import { useCompanionSpot } from "./useCompanionSpot";

const FRAMES_PER_SECOND = 30;

/**
 * Feeds Droppy's window only while it is on screen. Returns whether Droppy is out there now, so the chat does not show
 * a second one. `look` is read at every frame, so it follows the open chat's preset. `docked`: a page shows the
 * companion in its own portrait, so the floating one goes in meanwhile (unless something holds it out).
 */
export function useFloatingDroppy(
  overlay: OverlayPort,
  voice: VoiceConversation,
  settings: SpeechSettingsStore,
  stop: () => Promise<void>,
  status: CompanionStatusStore,
  look: () => CompanionLook,
  docked = false,
): boolean
{
  const lookRef = useRef(look);
  lookRef.current = look;

  const [floating, setFloating] = useState(false);
  const { t } = useTranslation("voice");
  const { notify } = useNotifications();

  useCompanionSpot(overlay);

  useEffect(() => {
    const apply = (): void => void overlay.setFloatingDroppy(settings.current.floating && !docked).catch(() => undefined);

    apply();

    return settings.subscribe(apply);
  }, [docked, overlay, settings]);

  // The saved choices go to Droppy's window; a change made in its menu is kept.
  useEffect(() => {
    let told = "";

    const apply = (): void => {
      const choice = { pinned: settings.current.droppyPinned, size: settings.current.droppySize, recorded: settings.current.droppyRecorded };
      const key = JSON.stringify(choice);

      if (key !== told) {
        told = key;
        void overlay.configureDroppy(choice).catch(() => undefined);
      }
    };

    apply();
    const unsubscribe = settings.subscribe(apply);

    const picked = overlay.onDroppySettings((choice) => {
      told = JSON.stringify(choice);

      if (choice.pinned !== settings.current.droppyPinned || choice.size !== settings.current.droppySize) {
        void settings.update({ droppyPinned: choice.pinned, droppySize: choice.size });
      }
    });

    return () => {
      unsubscribe();
      void picked.then((unlisten) => unlisten());
    };
  }, [overlay, settings]);

  useEffect(() => {
    let timer: number | null = null;
    const wording = new ActivityWording();

    const feed = (): void => {
      const snapshot = voice.snapshot();
      const now = voice.agent.now();
      const wall = Date.now();

      const said = BubbleActivity.said(snapshot.sentences, now);

      const root = document.documentElement;

      // Also while its first sentence is still being made into speech, so the bubble never blinks out.
      const kind = BubbleActivity.of({
        dictating: BubbleActivity.dictating(snapshot.heard),
        working: (snapshot.phase === "thinking" || snapshot.phase === "speaking") && said === null,
        activity: voice.activity.current,
      });

      const doing = wording.key(kind, performance.now());

      overlay.feedDroppy({
        activity: doing === null ? null : t(doing),
        bubble: settings.current.bubble,
        opacity: settings.current.opacity,
        bubbleOpacity: settings.current.bubbleOpacity,
        nameTag: settings.current.nameTag ? status.current : null,
        phase: snapshot.phase,
        level: voice.level(),
        mood: voice.agent.mood(),
        look: lookRef.current(),
        caption: settings.current.captions ? said?.text ?? null : null,
        captionOpacity: settings.current.captionOpacity,
        // On the wall clock, rounded: a sentence whose times did not move sends the same words, and Droppy's page keeps them.
        captionWords: said?.words.map((word) => ({ text: word.text, at: Math.round((wall + (said.startsAt + word.start - now) * 1000) / 20) * 20 })) ?? [],
        theme: { className: root.className, style: root.getAttribute("style") ?? "" },
      });
    };

    const shown = overlay.onDroppyShown((visible) => {
      setFloating(visible);

      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }

      if (visible) {
        feed();
        timer = window.setInterval(feed, 1000 / FRAMES_PER_SECOND);
      }
    });

    const asked = overlay.onDroppyRequest((request) => {
      if (request === "stop") {
        voice.interrupt();
        void stop();

        return;
      }

      // The user's own hands in the program Droppy worked in: it stops as Esc stops it, and both the user and its next turn
      // are told why.
      if (request === "takeover") {
        voice.interrupt();
        voice.noteTakeover();
        notify(t("floating.tookOver"));
        void stop();

        return;
      }

      // A microphone left open would go on listening unseen. "Droppy on top" is off now (the native side switched it off at
      // once), until the user switches it on again.
      if (request === "hide") {
        if (voice.snapshot().listening) {
          void voice.toggleListening();
        }

        void settings.update({ floating: false });

        return;
      }

      // A poke Droppy is not told of is a click.
      if (request === "press" || (request === "poke" && !settings.current.interactions.tripleClick)) {
        if (voice.snapshot().phase === "speaking") {
          voice.interrupt();
        } else {
          void voice.toggleListening();
        }
      }
    });

    return () => {
      if (timer !== null) {
        window.clearInterval(timer);
      }

      void shown.then((unlisten) => unlisten());
      void asked.then((unlisten) => unlisten());
    };
  }, [notify, overlay, settings, status, stop, t, voice]);

  return floating;
}
