import type { RenderEffectContext } from "@/Application/Chat/Images/Grid/Interfaces/RenderEffectContext";
import type { RenderEffectResult } from "@/Application/Chat/Images/Grid/Interfaces/RenderEffectResult";
import type { RenderEffectScene } from "@/Application/Chat/Images/Grid/Interfaces/RenderEffectScene";

/** Effects work on the SVG before rasterization, so their text and lines use the artwork's renderer and fonts. */
export interface RenderEffect
{
  readonly type: string;
  readonly summary: string;
  /** Besides `type`. */
  readonly properties: Readonly<Record<string, unknown>>;
  /** The first problem with `options`, or null. */
  validate(options: Readonly<Record<string, unknown>>): string | null;
  apply(scene: RenderEffectScene, options: Readonly<Record<string, unknown>>, context: RenderEffectContext): RenderEffectResult;
}
