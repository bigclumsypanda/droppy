import { useEffect } from "react";
import { useTranslation } from "react-i18next";

import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";
import type { LauncherPort } from "@/Application/Ports/Interfaces/LauncherPort";
import type { ChatNavigator } from "@/Views/Models/Chat/Navigation/ChatNavigator";
import { SCREENSHOT_SIDE } from "@/Views/Models/Launcher/Config/ScreenshotConfig";
import { LauncherPicture } from "@/Views/Models/Launcher/LauncherPicture";
import { LauncherSummons } from "@/Views/Models/Launcher/LauncherSummons";
import type { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

/** The user's prepared prompts, each heard from any program, go to the chat on screen as if asked from the launcher. */
export function usePromptShortcuts(bridge: LauncherPort & DesktopPort, settings: SpeechSettingsStore, navigator: ChatNavigator): void
{
  const { t } = useTranslation("voice");
  const { notify } = useNotifications();

  useEffect(() => {
    let applied = "";

    const apply = (): void => {
      const triggers = settings.current.launcher.prompts.map((prompt) => ({ id: prompt.id, trigger: prompt.enabled ? LauncherSummons.of(prompt) : { kind: "off" as const } }));
      const key = JSON.stringify(triggers);

      if (!settings.loaded || key === applied) {
        return;
      }

      applied = key;

      void bridge.setPromptShortcuts(triggers).catch((error: unknown) => {
        notify(t("shortcuts.promptFailed", { message: error instanceof Error ? error.message : String(error) }), { tone: "error" });
      });
    };

    apply();

    return settings.subscribe(apply);
  }, [bridge, notify, settings, t]);

  useEffect(() => {
    const heard = bridge.onPromptShortcut((id) => {
      const prompt = settings.current.launcher.prompts.find((known) => known.id === id);

      if (prompt === undefined || !prompt.enabled || (prompt.prompt.trim().length === 0 && !prompt.screenshot)) {
        return;
      }

      if (!prompt.screenshot) {
        navigator.ask(prompt.prompt);

        return;
      }

      void bridge
        .desktopGlance({ maxSide: SCREENSHOT_SIDE })
        .then((glance) => navigator.ask({ text: prompt.prompt, picture: LauncherPicture.file(glance), newChat: false }))
        .catch((error: unknown) => notify(t("summon.screenshotFailed", { message: error instanceof Error ? error.message : String(error) }), { tone: "error" }));
    });

    return () => {
      void heard.then((unlisten) => unlisten());
    };
  }, [bridge, navigator, notify, settings, t]);
}
