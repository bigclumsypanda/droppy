import { ArrowBigUp, ArrowBigUpDash, ChevronUp, Command, Hand, Keyboard, type LucideIcon, Option, PowerOff } from "lucide-react";

import type { LauncherSummonMode } from "@/Application/Preferences/Types/LauncherSummonMode";

/** As the keys are printed: ⌃ ⌥ ⌘ only on a Mac; a key without a sign is drawn as a keyboard. */
export const KNOCK_KEY_SIGNS: { readonly mac: Readonly<Record<string, LucideIcon>>; readonly other: Readonly<Record<string, LucideIcon>> } = {
  mac: { ctrl: ChevronUp, ControlRight: ChevronUp, shift: ArrowBigUp, ShiftRight: ArrowBigUp, alt: Option, AltRight: Option, CapsLock: ArrowBigUpDash },
  other: { shift: ArrowBigUp, ShiftRight: ArrowBigUp, CapsLock: ArrowBigUpDash },
};

export const KNOCK_KEY_FALLBACK_SIGN: LucideIcon = Keyboard;

export const SUMMON_MODE_SIGNS: { readonly mac: Readonly<Record<LauncherSummonMode, LucideIcon>>; readonly other: Readonly<Record<LauncherSummonMode, LucideIcon>> } = {
  mac: { knock: Hand, shortcut: Command, off: PowerOff },
  other: { knock: Hand, shortcut: Keyboard, off: PowerOff },
};
