import type { CompanionLook } from "./CompanionLook";
import type { CompanionPersona } from "./CompanionPersona";

/** A companion to wear: its look and who it is. Its picture is drawn from `look`; a preset keeps no image files. */
export interface CompanionPreset
{
  /** A built-in preset's id, or a chat's own preset's (the chat's id). */
  readonly id: string;
  /** What the preset is called on its tile; the companion's own name is `persona.name`. */
  readonly name: string;
  readonly look: CompanionLook;
  readonly persona: CompanionPersona;
}
