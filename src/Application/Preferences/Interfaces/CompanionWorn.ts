import type { CompanionLook } from "./CompanionLook";
import type { CompanionPersona } from "./CompanionPersona";

/** What one chat's companion looks like and who it is. */
export interface CompanionWorn
{
  /** Null: the companion of the Droppy page. */
  readonly presetId: string | null;
  readonly look: CompanionLook;
  readonly persona: CompanionPersona;
}
