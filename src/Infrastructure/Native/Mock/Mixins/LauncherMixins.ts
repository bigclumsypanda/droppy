import type { LauncherPort } from "@/Application/Ports/Interfaces/LauncherPort";

import type { MockNativeBridge } from "../Models/MockNativeBridge";

const NOTHING = (): void => undefined;

export const launcherMockMethods: ThisType<MockNativeBridge> & LauncherPort = {
  configureLauncher: () => Promise.resolve(),
  onLauncherShown: () => Promise.resolve(NOTHING),
  onLauncherSubmit: () => Promise.resolve(NOTHING),
  feedLauncher: NOTHING,
  onLauncherFeed: () => Promise.resolve(NOTHING),
  tellLauncherTyping: NOTHING,
  onLauncherTyping: () => Promise.resolve(NOTHING),
  submitLauncher: () => Promise.resolve(),
  dismissLauncher: () => Promise.resolve(),
  toggleLauncher: () => Promise.resolve(),
  setHotkey: () => Promise.resolve(),
  setPromptShortcuts: () => Promise.resolve(),
  onPromptShortcut: () => Promise.resolve(NOTHING),
};
