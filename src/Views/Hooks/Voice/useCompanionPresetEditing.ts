import { useEffect, useState, useSyncExternalStore } from "react";

import { CUSTOM_COMPANION_PRESET } from "@/Application/Preferences/Config/CompanionPresetConfig";
import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";
import type { CompanionPersona } from "@/Application/Preferences/Interfaces/CompanionPersona";
import type { CompanionPresetStore } from "@/Application/Preferences/Models/CompanionPresetStore";
import type { CompanionPresetEditing } from "@/Views/Models/Voice/Interfaces/CompanionPresetEditing";
import type { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";

const NO_PRESETS = (): () => void => () => undefined;

/**
 * The Droppy page edits what the chat wears. The default is changed in place, as always; the chat's own preset too.
 * A built-in preset never changes: the first change makes it the chat's own, after a yes when that replaces an own
 * one the chat already had. `chatId` null: the new chat, which takes the choice when it is kept.
 */
export function useCompanionPresetEditing(settings: SpeechSettingsStore, store: CompanionPresetStore | undefined, chatId: string | null, report: (error: unknown) => void): CompanionPresetEditing
{
  const preference = useSyncExternalStore((listener) => settings.subscribe(listener), () => settings.current);
  useSyncExternalStore(store === undefined ? NO_PRESETS : (listener) => store.subscribe(listener), () => store?.revision ?? 0);
  const [waiting, setWaiting] = useState<{ readonly chatId: string | null; readonly look: CompanionLook; readonly persona: CompanionPersona } | null>(null);
  const preset = store?.presetOf(chatId) ?? null;
  const own = store?.ownOf(chatId) ?? null;
  const look = preset?.look ?? preference.look;
  const persona = preset?.persona ?? { name: preference.name, instructions: preference.instructions };

  useEffect(() => {
    if (store !== undefined && chatId !== null) {
      void store.watch(chatId);
    }
  }, [chatId, store]);

  const change = (next: { readonly look: CompanionLook; readonly persona: CompanionPersona }): void => {
    if (store === undefined || preset === null) {
      return;
    }

    if (preset === own || own === null) {
      void store.keepOwn(chatId, next.look, next.persona, preset.name).catch(report);
    } else {
      setWaiting({ chatId, ...next });
    }
  };

  return {
    preset,
    own,
    look,
    persona,
    replacing: waiting !== null && waiting.chatId === chatId,
    // The pick is the user's too: new chats wear it. A chat's own preset is only that chat's.
    wear: (presetId) => {
      setWaiting(null);
      void store?.wear(chatId, presetId).catch(report);

      if (presetId !== CUSTOM_COMPANION_PRESET) {
        void settings.update({ companionPreset: presetId });
      }
    },
    changeLook: (next) => (preset === null ? void settings.update({ look: next }) : change({ look: next, persona })),
    changePersona: (patch) => (preset === null ? void settings.update(patch) : change({ look, persona: { ...persona, ...patch } })),
    replace: () => {
      if (waiting !== null && preset !== null && store !== undefined) {
        void store.keepOwn(waiting.chatId, waiting.look, waiting.persona, preset.name).catch(report);
      }

      setWaiting(null);
    },
    keep: () => setWaiting(null),
  };
}
