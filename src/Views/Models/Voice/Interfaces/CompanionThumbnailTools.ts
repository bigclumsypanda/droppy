import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";

import type { CompanionPicture } from "../Types/CompanionPicture";

import type { CompanionPalette } from "./CompanionPalette";

/** Stand-ins in tests. */
export interface CompanionThumbnailTools
{
  /** "building" while its shader program is built (asking starts it); null where it cannot be drawn. */
  readonly paint: (look: CompanionLook, palette: CompanionPalette) => HTMLCanvasElement | "building" | null;
  readonly copy: (picture: CompanionPicture, target: HTMLCanvasElement) => void;
  /** In an animation frame, `rest` milliseconds from now at the earliest. */
  readonly later: (run: () => void, rest: number) => void;
  /** Milliseconds. */
  readonly now: () => number;
  readonly recall?: (key: string) => Promise<CompanionPicture | null>;
  readonly keep?: (key: string, picture: HTMLCanvasElement) => void;
}
