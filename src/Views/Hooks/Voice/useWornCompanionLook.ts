import { useEffect, useSyncExternalStore } from "react";

import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";
import type { CompanionPresetStore } from "@/Application/Preferences/Models/CompanionPresetStore";
import type { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";

/** The look the chat wears: its preset's, or the Droppy page's when it has none (or no chat is open). */
export function useWornCompanionLook(settings: SpeechSettingsStore, presets: CompanionPresetStore, chatId: string | null): CompanionLook
{
  useEffect(() => {
    if (chatId !== null) {
      void presets.watch(chatId);
    }
  }, [chatId, presets]);

  return useSyncExternalStore((listener) => {
    const offSettings = settings.subscribe(listener);
    const offPresets = presets.subscribe(listener);

    return () => {
      offSettings();
      offPresets();
    };
  }, () => presets.presetOf(chatId)?.look ?? settings.current.look);
}
