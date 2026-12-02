import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";

import type { CompanionPalette } from "./CompanionPalette";

export interface CompanionThumbnailJob
{
  /** Null for a picture made ahead. */
  readonly target: HTMLCanvasElement | null;
  readonly key: string;
  readonly look: CompanionLook;
  readonly palette: CompanionPalette;
}
