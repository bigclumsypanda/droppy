import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";
import type { CompanionBubble } from "@/Application/Preferences/Types/CompanionBubble";

/** Sent from the main window many times a second while the floating Droppy is on screen. */
export interface DroppyFrame
{
  readonly phase: "idle" | "listening" | "thinking" | "speaking";
  /** 0..1. */
  readonly level: number;
  /** A `say` feeling. */
  readonly mood: string;
  readonly look: CompanionLook;
  /** Null while it says nothing. */
  readonly caption: string | null;
  /** `at` on the wall clock (`Date.now()` ms): the floating window shows each word as it is said, on its own frames. */
  readonly captionWords: readonly { readonly text: string; readonly at: number }[];
  readonly captionOpacity: number;
  /** Null unless it works and says nothing. */
  readonly activity: string | null;
  readonly bubble: CompanionBubble;
  readonly opacity: number;
  readonly bubbleOpacity: number;
  /** `context` 0..1; null when the name tag is switched off. */
  readonly nameTag: { readonly model: string | null; readonly context: number | null } | null;
  /** Root class and color variables, so Droppy wears the main window's colors. */
  readonly theme: { readonly className: string; readonly style: string };
}
