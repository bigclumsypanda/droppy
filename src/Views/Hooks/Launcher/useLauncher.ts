import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";

import type { LauncherFeed } from "@/Application/Ports/Interfaces/LauncherFeed";
import type { LauncherPort } from "@/Application/Ports/Interfaces/LauncherPort";
import type { OverlayPort } from "@/Application/Ports/Interfaces/OverlayPort";
import type { ChatNavigator } from "@/Views/Models/Chat/Navigation/ChatNavigator";
import type { SlashCommands } from "@/Views/Models/Commands/SlashCommands";
import { LauncherPicture } from "@/Views/Models/Launcher/LauncherPicture";
import { LauncherSession } from "@/Views/Models/Launcher/LauncherSession";
import { LauncherSummons } from "@/Views/Models/Launcher/LauncherSummons";
import type { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";
import type { VoiceConversation } from "@/Views/Models/Voice/VoiceConversation";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

/** A shortcut another program holds is said in a notification. */
export function useLauncher(parts: {
  readonly bridge: LauncherPort & OverlayPort;
  readonly voice: VoiceConversation;
  readonly settings: SpeechSettingsStore;
  readonly navigator: ChatNavigator;
  /** Without bringing the window forward. */
  readonly showChat: () => void;
  /** `/new` typed in the bar is done here; every other request, a prepared prompt's too, goes on as asked. */
  readonly commands: SlashCommands;
  readonly ownCommands: () => LauncherFeed["commands"];
  readonly place: () => LauncherFeed["place"];
  readonly recalled: () => LauncherFeed["recalled"];
}): void
{
  const { bridge, voice, settings, navigator, showChat, commands } = parts;
  // Read when the bar is fed: a caller's new function each render must not start a new session under a bar that is up
  // (the new one would never hear it came, so the bar stopped being told what the microphone hears).
  const ownCommands = useRef(parts.ownCommands);
  ownCommands.current = parts.ownCommands;
  const place = useRef(parts.place);
  place.current = parts.place;
  const recalled = useRef(parts.recalled);
  recalled.current = parts.recalled;
  const { t } = useTranslation("voice");
  const { notify } = useNotifications();

  useEffect(() => {
    let applied = "";

    const apply = (): void => {
      const summon = LauncherSummons.of(settings.current.launcher);
      const key = JSON.stringify(summon);

      if (key === applied) {
        return;
      }

      applied = key;

      void bridge.configureLauncher(summon).catch((error: unknown) => {
        notify(t("launcher.summonFailed", { message: error instanceof Error ? error.message : String(error) }), { tone: "error" });
      });
    };

    apply();

    return settings.subscribe(apply);
  }, [bridge, notify, settings, t]);

  useEffect(() => {
    const session = new LauncherSession({
      voice,
      launcher: bridge,
      overlay: bridge,
      ask: (ask) => {
        if (ask.newChat) {
          showChat();
        }

        navigator.ask(ask);
      },
      listens: () => settings.current.launcher.listen && settings.current.listeningOn,
      inputOn: () => settings.current.listeningOn,
      handsFree: () => settings.current.autoListen,
      theme: () => ({ className: document.documentElement.className, style: document.documentElement.getAttribute("style") ?? "" }),
      commands: () => ownCommands.current(),
      place: () => place.current(),
      recalled: () => recalled.current(),
    });

    const shown = bridge.onLauncherShown((up) => void (up ? session.summoned() : session.dismissed()));

    const submitted = bridge.onLauncherSubmit((asked) => {
      if (asked.pictureError !== null) {
        notify(t("launcher.screenshotFailed", { message: asked.pictureError }), { tone: "error" });
      }

      const picture = asked.picture === null ? null : LauncherPicture.file(asked.picture);

      // A command done here asks nothing, so the session waits for no answer; a picture that could not be taken leaves
      // nothing to send when nothing was typed.
      const ask = commands.fromBar({ text: asked.text, picture, newChat: asked.newChat });

      if (ask !== null && (ask.text.length > 0 || ask.picture !== null)) {
        session.submitted(ask);
      }
    });

    const typing = bridge.onLauncherTyping(() => session.typing());

    return () => {
      session.dispose();
      void shown.then((unlisten) => unlisten());
      void submitted.then((unlisten) => unlisten());
      void typing.then((unlisten) => unlisten());
    };
  }, [bridge, commands, navigator, notify, settings, showChat, t, voice]);
}
