import type { RenderEffectScene } from "@/Application/Chat/Images/Grid/Interfaces/RenderEffectScene";

export interface RenderEffectResult
{
  readonly scene: RenderEffectScene;
  readonly report: Readonly<Record<string, unknown>>;
}
