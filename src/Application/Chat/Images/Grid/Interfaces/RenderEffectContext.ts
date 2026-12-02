import type { RenderEffectLayer } from "@/Application/Chat/Images/Grid/Interfaces/RenderEffectLayer";

/** Computed only when asked for. */
export interface RenderEffectContext
{
  /** In paint order, with frame-space boxes. */
  readonly layers: () => readonly RenderEffectLayer[];
}
