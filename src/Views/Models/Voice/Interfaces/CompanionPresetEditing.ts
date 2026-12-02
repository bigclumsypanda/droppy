import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";
import type { CompanionPersona } from "@/Application/Preferences/Interfaces/CompanionPersona";
import type { CompanionPreset } from "@/Application/Preferences/Interfaces/CompanionPreset";

/** The companion the Droppy page shows and changes: the one the open chat (or the new chat) wears. */
export interface CompanionPresetEditing
{
  /** Null: the default companion, the one every chat without a preset wears. */
  readonly preset: CompanionPreset | null;
  /** The chat's own preset, which changes to a worn preset go into. */
  readonly own: CompanionPreset | null;
  readonly look: CompanionLook;
  readonly persona: CompanionPersona;
  /** A change to a built-in preset that would replace the chat's own preset, waiting for the user's yes. */
  readonly replacing: boolean;
  readonly wear: (presetId: string | null) => void;
  readonly changeLook: (look: CompanionLook) => void;
  readonly changePersona: (patch: Partial<CompanionPersona>) => void;
  readonly replace: () => void;
  readonly keep: () => void;
}
