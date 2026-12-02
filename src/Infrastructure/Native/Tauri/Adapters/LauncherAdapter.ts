import { invoke } from "@tauri-apps/api/core";
import { emitTo, listen } from "@tauri-apps/api/event";

import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import type { LauncherAsked } from "@/Application/Ports/Interfaces/LauncherAsked";
import type { LauncherFeed } from "@/Application/Ports/Interfaces/LauncherFeed";
import type { LauncherPort } from "@/Application/Ports/Interfaces/LauncherPort";

export class LauncherAdapter
{
  static create(): LauncherPort
  {
    return {
      configureLauncher: async (summon) => {
        try {
          await invoke("launcher.configure", { request: { summon } });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },
      onLauncherShown: async (listener) => {
        const summoned = await listen("launcher:summoned", () => listener(true));
        const dismissed = await listen("launcher:dismissed", () => listener(false));

        return () => {
          summoned();
          dismissed();
        };
      },
      onLauncherSubmit: (listener) => listen<LauncherAsked>("launcher:submit", (event) => typeof event.payload?.text === "string" && listener(event.payload)),
      feedLauncher: (feed) => void emitTo("launcher", "launcher:feed", feed).catch(() => undefined),
      onLauncherFeed: (listener) => listen<LauncherFeed>("launcher:feed", (event) => listener(event.payload)),
      tellLauncherTyping: () => void emitTo("main", "launcher:typing").catch(() => undefined),
      onLauncherTyping: (listener) => listen("launcher:typing", () => listener()),
      submitLauncher: (ask) => invoke("launcher.submit", { request: ask }),
      dismissLauncher: (giveBack) => invoke("launcher.dismiss", { request: { giveBack } }),
      toggleLauncher: () => invoke("launcher.summon", {}),
      setHotkey: async (hotkey, keys) => {
        try {
          await invoke("hotkey.set", { request: { hotkey, keys } });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },
      setPromptShortcuts: async (prompts) => {
        try {
          await invoke("hotkey.set_prompts", { request: { prompts } });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },
      onPromptShortcut: (listener) => listen<string>("hotkey:prompt", (event) => typeof event.payload === "string" && listener(event.payload)),
    };
  }
}
