import type { ReactNode } from "react";

import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";

/** The Presets tab of the wardrobe: groups of whole companions to wear, each pictured and tried on when pointed at. */
export interface CompanionPresetTiles
{
  /** What the chat wears, above the tiles. */
  readonly status: ReactNode;
  readonly groups: readonly {
    readonly name: string;
    /** `title`: the tooltip, when it says more than the label. */
    readonly tiles: readonly { readonly id: string; readonly label: string; readonly title?: string; readonly look: CompanionLook; readonly selected: boolean }[];
  }[];
  readonly onPick: (id: string) => void;
}
