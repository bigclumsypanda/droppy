// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";

import type { LauncherFeed } from "@/Application/Ports/Interfaces/LauncherFeed";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { useLauncher } from "@/Views/Hooks/Launcher/useLauncher";
import { ChatNavigator } from "@/Views/Models/Chat/Navigation/ChatNavigator";
import { SlashCommands } from "@/Views/Models/Commands/SlashCommands";
import { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";
import type { VoiceConversation } from "@/Views/Models/Voice/VoiceConversation";
import { NotificationsContext } from "@/Views/Providers/Notifications/notifications-context";

const NOTIFICATIONS = { notify: () => undefined };

describe("useLauncher", () => {
  it("keeps one session for the bar through re-renders that hand it new functions", () => {
    const bridge = new MockNativeBridge();
    let subscribed = 0;
    const onLauncherShown = bridge.onLauncherShown.bind(bridge);

    bridge.onLauncherShown = (listener) => {
      subscribed += 1;

      return onLauncherShown(listener);
    };

    const parts = {
      bridge,
      voice: {} as VoiceConversation,
      settings: new SpeechSettingsStore(null),
      navigator: new ChatNavigator(),
      showChat: () => undefined,
      commands: new SlashCommands({ newChat: () => undefined }),
      place: () => ({ project: null, agent: null }),
      recalled: () => [],
    };

    const view = renderHook(({ own }: { readonly own: () => LauncherFeed["commands"] }) => useLauncher({ ...parts, ownCommands: own }), {
      initialProps: { own: () => [] },
      wrapper: ({ children }: { readonly children: ReactNode }) => <NotificationsContext.Provider value={NOTIFICATIONS}>{children}</NotificationsContext.Provider>,
    });

    view.rerender({ own: () => [] });
    view.rerender({ own: () => [] });

    expect(subscribed).toBe(1);
  });
});
