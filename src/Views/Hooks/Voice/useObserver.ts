import { useEffect } from "react";
import { useTranslation } from "react-i18next";

import { OBSERVER_GOES_ON, OBSERVER_RECORD_REQUEST, OBSERVER_REQUEST } from "@/Application/Agents/Config/ObserverConfig";
import type { Observer } from "@/Application/Agents/Models/Observer";
import type { ComputerSoundPort } from "@/Application/Ports/Interfaces/ComputerSoundPort";
import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";
import type { LauncherPort } from "@/Application/Ports/Interfaces/LauncherPort";
import type { OverlayPort } from "@/Application/Ports/Interfaces/OverlayPort";
import { HOTKEY_PREFERENCES } from "@/Application/Preferences/Config/LauncherPreferenceConfig";
import { ObserverPreferenceReader } from "@/Application/Preferences/Models/ObserverPreferenceReader";
import type { ChatNavigator } from "@/Views/Models/Chat/Navigation/ChatNavigator";
import { SCREENSHOT_SIDE } from "@/Views/Models/Launcher/Config/ScreenshotConfig";
import { LauncherPicture } from "@/Views/Models/Launcher/LauncherPicture";
import type { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";
import type { VoiceConversation } from "@/Views/Models/Voice/VoiceConversation";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

/** Milliseconds. */
const QUIET_CHECK_MS = 250;

/** Pixels (the most a glance takes). */

/**
 * Glances wait for Droppy to be quiet. While the user talks no glance is taken, and their screen as they began to
 * speak goes with their words.
 */
export function useObserver(parts: {
  readonly observer: Observer;
  readonly overlay: OverlayPort & LauncherPort & DesktopPort & ComputerSoundPort;
  readonly voice: VoiceConversation;
  readonly settings: SpeechSettingsStore;
  readonly navigator: ChatNavigator;
  readonly stop: () => Promise<void>;
}): void
{
  const { observer, overlay, voice, settings, navigator, stop } = parts;
  const { t } = useTranslation("voice");
  const { notify } = useNotifications();

  // One another program holds is said in a notification.
  useEffect(() => {
    const applied = new Map<string, string>();

    const apply = (): void => {
      for (const { hotkey, setting } of HOTKEY_PREFERENCES) {
        const keys = settings.current.launcher[setting];

        if (applied.get(hotkey) === keys) {
          continue;
        }

        applied.set(hotkey, keys);

        void overlay.setHotkey(hotkey, keys.length > 0 ? keys : null).catch((error: unknown) => {
          notify(t("summon.hotkeyFailed", { name: t(`summon.hotkeys.${hotkey}`), message: error instanceof Error ? error.message : String(error) }), { tone: "error" });
        });
      }
    };

    apply();

    return settings.subscribe(apply);
  }, [notify, overlay, settings, t]);

  useEffect(() => {
    // Glances are paced from Droppy's last word, so remarks never pile up.
    let silentSince = Date.now();

    let userTalking = false;

    const heardUser = (): void => {
      const heard = voice.snapshot().heard;
      const talking = heard.speaking || heard.partial.length > 0 || heard.finals.length > 0;

      if (talking && !userTalking && observer.on) {
        void overlay.desktopGlance({}).then((glance) => observer.heardUser({ mediaType: "image/jpeg", dataBase64: glance.data })).catch(() => undefined);
      }

      userTalking = talking;
    };

    // No glance is taken over a conversation.
    const silent = (): boolean => {
      heardUser();

      const quietNow = voice.snapshot().phase !== "speaking" && !voice.agent.busy && !userTalking;

      if (!quietNow) {
        silentSince = Date.now();
      }

      return quietNow;
    };

    const unsubscribe = voice.subscribe(() => silent());

    // Droppy's speech ends between snapshots (its playback), so quiet is checked a few times a second.
    const quiet = (): Promise<void> =>
      new Promise((resolve) => {
        const timer = window.setInterval(() => {
          if (silent()) {
            window.clearInterval(timer);
            resolve();
          }
        }, QUIET_CHECK_MS);

        if (silent()) {
          window.clearInterval(timer);
          resolve();
        }
      });

    // Read at each look and each batch of sound: a change applies at once.
    observer.useVoice({
      quiet,
      silentSince: () => (silent() ? silentSince : Date.now()),
      seconds: () => settings.current.observerSeconds,
      tuning: () => ObserverPreferenceReader.tuning(settings.current.observer),
    });

    // The Listening switch is the microphone's, so the sound is heard with it off too (the recognizer loads for it).
    observer.useHearing({
      port: overlay,
      recognizer: () => ({ id: settings.current.recognizerId, language: settings.current.recognitionLanguage }),
      droppySpeaking: () => voice.snapshot().phase === "speaking",
      everyMs: () => settings.current.observer.soundSeconds * 1000,
    });

    observer.onContinue(() => navigator.ask(OBSERVER_GOES_ON));

    return unsubscribe;
  }, [observer, navigator, overlay, settings, voice]);

  // A settings change starts the recording again with them; it stops with observer mode.
  useEffect(() => {
    let running: string | null = null;

    const apply = (): void => {
      const tuning = ObserverPreferenceReader.tuning(settings.current.observer);
      const recording = { everyMs: Math.round(tuning.recordEveryMs), side: tuning.recordSide, frames: tuning.recordFrames };
      const wanted = observer.on && observer.recording ? JSON.stringify(recording) : null;

      if (wanted === running) {
        return;
      }

      running = wanted;

      void (wanted === null ? overlay.desktopRecordStop() : overlay.desktopRecordStart(recording)).catch(() => undefined);
    };

    apply();
    const unwatched = observer.subscribe(apply);
    const unset = settings.subscribe(apply);

    return () => {
      unwatched();
      unset();
      void overlay.desktopRecordStop().catch(() => undefined);
    };
  }, [observer, overlay, settings]);

  useEffect(() => {
    const asked = overlay.onDroppyRequest((request) => {
      if (request === "stop" || request === "takeover") {
        observer.stop();

        return;
      }

      // For the chat on screen without a word (it reaches a turn under way).
      if (request === "screenshot") {
        void overlay
          .desktopGlance({ maxSide: SCREENSHOT_SIDE })
          .then((glance) => navigator.ask({ text: "", picture: LauncherPicture.file(glance), newChat: false }))
          .catch((error: unknown) => notify(t("summon.screenshotFailed", { message: error instanceof Error ? error.message : String(error) }), { tone: "error" }));

        return;
      }

      if (request === "record" && !(observer.on && observer.recording)) {
        observer.record(true);

        if (!observer.on) {
          navigator.ask(OBSERVER_RECORD_REQUEST);
        }

        return;
      }

      if (request !== "observer" && request !== "record") {
        return;
      }

      if (!observer.on) {
        observer.record(false);
        navigator.ask(OBSERVER_REQUEST);

        return;
      }

      observer.stop();
      voice.interrupt();
      void stop();
    });

    return () => {
      void asked.then((unlisten) => unlisten());
    };
  }, [notify, observer, navigator, overlay, stop, t, voice]);
}
